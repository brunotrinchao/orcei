import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Verificação de assinatura do webhook Assinafy — Standard Webhooks.
 *
 * Formato real (documentação oficial da Assinafy, "Como verificar
 * assinaturas"): o painel gera um segredo com prefixo `whsec_` cujo
 * restante é base64, e cada entrega traz os headers:
 * - `webhook-signature`: uma ou mais entradas separadas por espaço, no
 *   formato `v1,<assinatura base64>`. A entrega é válida se QUALQUER
 *   entrada v1 conferir.
 * - `webhook-id`: ID da mensagem (idêntico em retries — use para
 *   deduplicação/observabilidade).
 * - `webhook-timestamp`: Unix timestamp em segundos.
 *
 * Conteúdo assinado (nunca re-serializar o JSON):
 *   `{webhook-id}.{webhook-timestamp}.{corpo cru exatamente como recebido}`
 *
 * Algoritmo: HMAC-SHA256 do conteúdo assinado com a chave decodificada
 * do segredo, resultado em base64.
 *
 * Proteção contra replay: entregas com `webhook-timestamp` a mais de
 * `ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS` (default 5 min) do
 * relógio do servidor são rejeitadas.
 *
 * NÃO existe fallback para `x-assinafy-signature` (HMAC hex) nem para
 * `x-assinafy-secret` (segredo puro): esses formatos nunca foram o
 * formato real da Assinafy e aceitá-los enfraqueceria a verificação.
 */

export const ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS = 300

/**
 * Decodifica o segredo do webhook: remove o prefixo `whsec_` e decodifica
 * o restante como base64. Se o valor não tiver o prefixo, trata o valor
 * inteiro como base64. Se a decodificação não for válida (caracteres fora
 * do alfabeto base64 ou resultado vazio), usa os bytes UTF-8 do valor
 * como fallback — assim um segredo legado sem base64 ainda funciona,
 * em vez de quebrar a verificação com exceção.
 */
export function decodeAssinafyWebhookSecret(secret: string): Buffer {
  const value = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret
  const cleaned = value.trim()
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) && cleaned.length % 4 !== 1) {
    const decoded = Buffer.from(cleaned, 'base64')
    if (decoded.length > 0) return decoded
  }
  return Buffer.from(secret, 'utf8')
}

export interface AssinafyWebhookVerificationInput {
  /** Valor do header `webhook-signature` (ex.: `v1,<base64>`). */
  signature: unknown
  /** Valor do header `webhook-id`. */
  webhookId: unknown
  /** Valor do header `webhook-timestamp` (Unix, segundos). */
  webhookTimestamp: unknown
  /** Corpo da requisição exatamente como recebido (string do readRawBody). */
  rawBody: string
  /** Segredo configurado (ASSINAFY_WEBHOOK_SECRET), com ou sem `whsec_`. */
  secret: string
  /** Tolerância de replay em segundos (default 300). */
  toleranceSeconds?: number
  /** Relógio em segundos (default: agora). Existe para os testes. */
  nowSeconds?: number
}

/** Comparação em tempo constante que nunca lança com tamanhos diferentes. */
function safeEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

/**
 * Verifica uma entrega do webhook Assinafy. Retorna `false` (nunca lança)
 * para: segredo ausente, qualquer header ausente/inválido, timestamp fora
 * da tolerância, ou nenhuma entrada v1 conferindo.
 */
export function verifyAssinafyWebhookSignature(input: AssinafyWebhookVerificationInput): boolean {
  const { signature, webhookId, webhookTimestamp, rawBody, secret } = input
  if (!secret || typeof secret !== 'string') return false
  if (typeof signature !== 'string' || !signature) return false
  if (typeof webhookId !== 'string' || !webhookId) return false
  if (typeof webhookTimestamp !== 'string' || !webhookTimestamp) return false
  if (typeof rawBody !== 'string') return false

  const timestamp = Number(webhookTimestamp)
  if (!Number.isFinite(timestamp) || !Number.isInteger(timestamp)) return false
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000)
  const tolerance = input.toleranceSeconds ?? ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS
  if (Math.abs(now - timestamp) > tolerance) return false

  const key = decodeAssinafyWebhookSecret(secret)
  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`
  const expected = createHmac('sha256', key).update(signedContent).digest('base64')

  // Uma ou mais entradas `v1,<base64>` separadas por espaço (rotação de
  // chave): basta UMA conferir. Outras versões são ignoradas.
  const entries = signature.split(/\s+/).filter(Boolean)
  for (const entry of entries) {
    const [version, value] = entry.split(',', 2)
    if (version !== 'v1' || !value) continue
    if (safeEqual(Buffer.from(value), Buffer.from(expected))) return true
  }
  return false
}
