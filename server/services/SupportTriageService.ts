/**
 * Agente de triagem do suporte — 24h, sem polling, sem streaming, sem job.
 *
 * Fluxo por mensagem (no máximo 1 chamada de LLM por mensagem):
 *  1. Pedido de humano → escala direto.
 *  2. Tenta o LLM (cadeia DeepSeek → Gemini → Cloudflare → OpenRouter, a
 *     mesma do AIService, já configurada por env vars). Sem chave configurada
 *     o AIService falha rápido e caímos no passo 3 — nada quebra.
 *  3. Triagem por regras + FAQ (server/utils/support-kb.ts) — custo zero.
 *  4. Sem resposta → escala para o Bruno com resumo/categoria/prioridade.
 *
 * O suporte NÃO consome créditos do usuário: a chamada de IA é só registrada
 * no AiUsageLog (ação "support-triage"), como já acontece nas outras ações.
 */
import { AIService } from './AIService'
import {
  answerByRules,
  detectCategory,
  detectPriority,
  kbContextForLlm,
  wantsHuman,
} from '../utils/support-kb'

export interface TriageResult {
  /** Texto a devolver ao usuário no chat. */
  reply: string
  /** true quando o agente resolveu sozinho (sem abrir fila para o Bruno). */
  resolved: boolean
  category: string
  priority: 'baixa' | 'media' | 'alta'
  /** Resumo de 1 frase para o ticket. */
  summary: string
  /** 'llm' | 'regras' | 'escalado' — para depuração, não é mostrado ao usuário. */
  via: 'llm' | 'regras' | 'escalado'
}

const ESCALATE_TOKEN = '[ESCALAR]'
const MAX_SUMMARY = 140

const ESCALATION_REPLY =
  'Entendi — vou encaminhar isso para nossa equipe. Um atendente vai te responder por aqui mesmo. Se quiser, já pode deixar mais detalhes do problema.'

function makeSummary(message: string): string {
  const oneLine = message.replace(/\s+/g, ' ').trim()
  return oneLine.length > MAX_SUMMARY ? `${oneLine.slice(0, MAX_SUMMARY)}…` : oneLine
}

export const SupportTriageService = {
  async triage(message: string, profileId: string): Promise<TriageResult> {
    const category = detectCategory(message)
    const priority = detectPriority(message)
    const summary = makeSummary(message)

    // Pedido explícito de humano: sem tentar resolver.
    if (wantsHuman(message)) {
      return { reply: ESCALATION_REPLY, resolved: false, category, priority, summary, via: 'escalado' }
    }

    // 1) LLM (plugável: sem chave, falha rápido e cai nas regras).
    try {
      const prompt = [
        'Você é o agente de suporte do OrceiFácil (app de orçamentos com IA para prestadores de serviço).',
        'Responda em português, de forma curta (no máximo 5 frases), usando SOMENTE a base abaixo.',
        'Não invente valores, links, recursos ou prazos. Se a pergunta não puder ser respondida com a base, responda EXATAMENTE: [ESCALAR].',
        '',
        'BASE DE CONHECIMENTO:',
        kbContextForLlm(message),
        '',
        `MENSAGEM DO USUÁRIO: ${message}`,
      ].join('\n')

      const text = await AIService.generateDescription(prompt, 1024, {
        profileId,
        action: 'support-triage',
      })
      const reply = (text || '').trim()
      if (reply && reply !== ESCALATE_TOKEN && !reply.includes(ESCALATE_TOKEN)) {
        return { reply, resolved: true, category, priority, summary, via: 'llm' }
      }
    } catch (err) {
      // Sem LLM configurado, timeout ou erro de provedor: segue para as regras.
      console.warn('[SupportTriage] LLM indisponível, usando regras:', (err as Error)?.message || err)
    }

    // 2) Regras + FAQ (custo zero).
    const entry = answerByRules(message)
    if (entry) {
      return { reply: entry.answer, resolved: true, category: entry.category, priority, summary, via: 'regras' }
    }

    // 3) Não resolveu: escala.
    return { reply: ESCALATION_REPLY, resolved: false, category, priority, summary, via: 'escalado' }
  },
}
