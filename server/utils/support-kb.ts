/**
 * Base de conhecimento do suporte OrceiFácil.
 *
 * Usada em dois lugares, sem custo extra:
 *  1. Como contexto do agente de IA (quando há provedor de LLM configurado).
 *  2. Como triagem guiada por regras (quando NÃO há LLM) — o chat continua
 *     funcionando e resolvendo dúvidas comuns sem gastar nada.
 *
 * REGRA DE OURO: só afirme o que está escrito aqui. Valores, links e fluxos
 * mudam — ao mudar o produto, atualize este arquivo junto.
 */

export interface SupportKbEntry {
  id: string
  category: string
  keywords: string[]
  answer: string
}

export const SUPPORT_KB: SupportKbEntry[] = [
  {
    id: 'criar-orcamento',
    category: 'orcamento',
    keywords: ['orcamento', 'criar', 'montar', 'gerar', 'fazer'],
    answer:
      'Para criar um orçamento: cole a conversa com o cliente e a IA identifica os serviços — ela procura no histórico da sua empresa serviços já feitos ou cria novos. Depois você seleciona os serviços e o cliente (a IA também cria o cliente se ele estiver na conversa), pode adicionar up-sell, informa as formas de pagamento aceitas e envia por e-mail automaticamente ou por WhatsApp.',
  },
  {
    id: 'aprovacao-cliente',
    category: 'orcamento',
    keywords: ['aprovacao', 'aprovar', 'aprovou', 'aceitou', 'aceite', 'recusou', 'recusa', 'pdf', 'cliente', 'link'],
    answer:
      'O cliente recebe um link por e-mail ou WhatsApp para analisar o orçamento e aprovar ou recusar ali mesmo — a aprovação NÃO é feita em PDF. O PDF é enviado ao cliente só como um item extra, depois do aceite. Você acompanha na página do orçamento se o cliente abriu ou clicou no link, e pode conversar com ele ali se ele tiver dúvidas ou pedir desconto.',
  },
  {
    id: 'assinatura',
    category: 'assinatura',
    keywords: ['assinar', 'assinatura', 'documento', 'contrato', 'assinafy'],
    answer:
      'Quando o cliente aprova o orçamento no link, ele recebe um e-mail para assinar o documento. Se você informou uma data de início, ela é adicionada à sua agenda do Google com o PDF do orçamento anexado.',
  },
  {
    id: 'creditos-pacotes',
    category: 'pagamento_creditos',
    keywords: ['credito', 'pacote', 'preco', 'valor', 'plano', 'mensalidade', 'saldo', 'comprar', 'custa', 'custo', 'quanto'],
    answer:
      'Os créditos não têm mensalidade — são vitalícios. Pacotes: Crédito Avulso R$ 5,99 (1 crédito), Starter R$ 29 (10 créditos), Profissional R$ 69 (30 créditos) e Agência R$ 149 (100 créditos). Você compra em Planos & Créditos e o saldo aparece no seu perfil. Seu primeiro orçamento é grátis, sem cartão de crédito.',
  },
  {
    id: 'login-cadastro',
    category: 'login_acesso',
    keywords: ['login', 'entrar', 'acesso', 'acessar', 'cadastro', 'conta', 'senha', 'google', 'esqueci'],
    answer:
      'O acesso é feito com a conta Google, sem senha. Se ainda não tem conta, crie grátis em /auth/cadastro — é só clicar em "Entrar com Google". Se já tem conta, use o mesmo botão na tela de login. Verifique se está usando a mesma conta Google do cadastro.',
  },
  {
    id: 'enviar-orcamento',
    category: 'orcamento',
    keywords: ['enviar', 'email', 'whatsapp', 'mandar', 'compartilhar', 'orcamento'],
    answer:
      'Na tela do orçamento, você envia por e-mail automaticamente ou por WhatsApp. O cliente recebe o link para analisar, conversar com você e aprovar ou recusar. Depois da aprovação, ele recebe o e-mail para assinar.',
  },
  {
    id: 'pagamento-cliente',
    category: 'orcamento',
    keywords: ['pagamento', 'cartao', 'pix', 'boleto', 'parcelar', 'parcela', 'cliente', 'orcamento'],
    answer:
      'Ao montar o orçamento você informa as formas de pagamento que aceita, e elas aparecem para o cliente no link do orçamento. Para comprar créditos, o pagamento é feito no checkout seguro em Planos & Créditos.',
  },
  {
    id: 'up-sell',
    category: 'orcamento',
    keywords: ['upsell', 'up-sell', 'adicional', 'extra', 'sugerir', 'servico'],
    answer:
      'Ao criar o orçamento você pode adicionar up-sell — serviços adicionais sugeridos ao cliente junto com o orçamento principal. É só incluir os itens extras antes de enviar.',
  },
]

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const HUMAN_REQUEST = /(humano|atendente|pessoa|falar com alguem|falar com alguém|suporte humano|quero atendimento)/i

const URGENT = /(urgente|nao consigo entrar|não consigo entrar|nao consigo acessar|não consigo acessar|pagamento duplicado|cobranca indevida|cobrança indevida|perdi acesso|conta bloqueada|erro ao pagar)/i

const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  { category: 'pagamento_creditos', keywords: ['credito', 'pacote', 'pagamento', 'plano', 'mensalidade', 'saldo', 'comprar', 'preco', 'valor', 'cobranca', 'fatura'] },
  { category: 'login_acesso', keywords: ['login', 'entrar', 'acesso', 'acessar', 'senha', 'google', 'cadastro', 'conta'] },
  { category: 'assinatura', keywords: ['assinar', 'assinatura', 'documento', 'contrato'] },
  { category: 'orcamento', keywords: ['orcamento', 'proposta', 'cliente', 'enviar', 'aprovar', 'pdf', 'servico'] },
]

export function wantsHuman(text: string): boolean {
  return HUMAN_REQUEST.test(text)
}

export function detectCategory(text: string): string {
  const norm = normalize(text)
  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((k) => norm.includes(normalize(k)))) return category
  }
  return 'outro'
}

export function detectPriority(text: string): 'baixa' | 'media' | 'alta' {
  if (URGENT.test(text)) return 'alta'
  return 'media'
}

/** Pontua as entradas da base por sobreposição de palavras-chave. */
export function matchKb(text: string): Array<{ entry: SupportKbEntry; score: number }> {
  const norm = normalize(text)
  return SUPPORT_KB.map((entry) => ({
    entry,
    score: entry.keywords.filter((k) => norm.includes(normalize(k))).length,
  }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)
}

/** Resposta por regras: precisa de pelo menos 1 palavra-chave forte. */
export function answerByRules(text: string): SupportKbEntry | null {
  const matches = matchKb(text)
  if (!matches.length) return null
  // Exige 2 acertos, exceto quando a frase é quase igual a uma keyword.
  const best = matches[0]
  if (best.score >= 2) return best.entry
  const norm = normalize(text)
  if (best.entry.keywords.some((k) => normalize(k) === norm)) return best.entry
  return null
}

/** Texto curto da base para injetar como contexto do LLM. */
export function kbContextForLlm(text: string): string {
  const matches = matchKb(text).slice(0, 4)
  const entries = matches.length ? matches.map((m) => m.entry) : SUPPORT_KB
  return entries.map((e) => `- ${e.answer}`).join('\n')
}
