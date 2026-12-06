export function useAppUrl() {
  const config = useRuntimeConfig()
  const requestUrl = useRequestURL()

  // Parâmetros de campanha que atravessam o salto landing → app.
  // Sem eles, um clique vindo do blog (ex.: utm_campaign=monetizacao-automatica)
  // chega à landing com origem e some no login do app — a medição para no
  // meio do funil. São só query params: auth e checkout os ignoram.
  const UTM_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const

  // `extraParams` permite passar parâmetros próprios do fluxo junto com o
  // UTM — ex.: getAppUrl('/auth/cadastro', { redirect: '/planos?pack=x&checkout=1' }).
  // Os valores vão codificados (URLSearchParams) e chegam decodificados no app.
  const getAppUrl = (path: string = '/auth/login', extraParams: Record<string, string> = {}) => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`
    const hostname = requestUrl.hostname

    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      const query = new URLSearchParams(extraParams).toString()
      return query ? `${cleanPath}?${query}` : cleanPath
    }

    const base = config.public.appUrl || 'https://app.orceifacil.com.br'
    const forwarded = new URLSearchParams()
    for (const key of UTM_PARAMS) {
      const value = requestUrl.searchParams.get(key)
      if (value) forwarded.set(key, value)
    }
    for (const [key, value] of Object.entries(extraParams)) {
      if (value) forwarded.set(key, value)
    }
    const query = forwarded.toString()
    return query ? `${base}${cleanPath}?${query}` : `${base}${cleanPath}`
  }

  const isExternalUrl = () => {
    const hostname = requestUrl.hostname
    return hostname !== 'localhost' && hostname !== '127.0.0.1'
  }

  return {
    getAppUrl,
    isExternalUrl
  }
}
