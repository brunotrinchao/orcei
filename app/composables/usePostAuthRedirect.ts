/**
 * Destino pós-login / pós-cadastro, com proteção contra open redirect.
 *
 * O visitante pode chegar ao auth com um destino explícito — ex.:
 * `/auth/cadastro?redirect=/planos?pack=starter_pack&checkout=1`, vindo de
 * um botão "Comprar" da landing. Depois do Google login ele deve voltar
 * para esse destino (ou, se o wizard ainda não foi concluído, o middleware
 * o guarda em `?next=` até o fim do onboarding). Só aceitamos caminhos
 * internos da lista abaixo; qualquer outra coisa (URL externa, `//`,
 * caminho fora da lista) vira `null` e o fluxo cai no destino padrão.
 */
const ALLOWED_POST_AUTH_PATHS = [
  '/dashboard',
  '/onboarding',
  '/orcamentos',
  '/planos',
  '/clientes',
  '/catalogo',
  '/agenda',
  '/relatorios',
  '/configuracoes'
] as const

const ALLOWED_QUERY_KEYS = new Set([
  'pack',
  'checkout',
  'new',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term'
])

export function resolvePostAuthRedirect(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return null
  if (raw.startsWith('//') || raw.includes('\\')) return null

  let parsed: URL
  try {
    parsed = new URL(raw, 'https://app.orceifacil.com.br')
  } catch {
    return null
  }

  if (parsed.origin !== 'https://app.orceifacil.com.br') return null
  if (!(ALLOWED_POST_AUTH_PATHS as readonly string[]).includes(parsed.pathname)) return null

  const query = new URLSearchParams()
  parsed.searchParams.forEach((value, key) => {
    if (ALLOWED_QUERY_KEYS.has(key)) query.set(key, value)
  })
  const qs = query.toString()
  return qs ? `${parsed.pathname}?${qs}` : parsed.pathname
}

export function usePostAuthRedirect() {
  const route = useRoute()
  // As páginas de auth usam `?redirect=`; o middleware usa `?next=` quando
  // empurra o usuário para o onboarding. Os dois valem em qualquer lugar.
  const redirect = computed(() =>
    resolvePostAuthRedirect(route.query.redirect ?? route.query.next)
  )
  return { redirect }
}
