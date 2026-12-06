import { ref, computed, watchEffect } from 'vue'
import { Sparkles, ShieldCheck, Zap, ArrowRight, ArrowLeft, Loader2 } from 'lucide-vue-next'

export function useLoginPage() {
  const { loggedIn, fetch: refreshSession } = useUserSession()
  const { data: systemInfo } = useFetch<any>('/api/system/status', { key: 'system-status' })
  const { notify } = useAlerts()
  const { login } = useGoogleLogin()
  // Quem veio com destino explícito (ex.: "Entrar" a partir do cadastro com
  // um checkout pendente) segue para ele depois do login, em vez do dashboard.
  const { redirect } = usePostAuthRedirect()
  const config = useRuntimeConfig()

  // Link de volta para a página principal. O siteUrl do runtime pode vir
  // como localhost quando a variável não está configurada no ambiente —
  // nesse caso usa o endereço público. (Mesmo padrão de useSignupPage.)
  const siteUrl = computed(() => {
    const raw = (config.public.siteUrl as string) || ''
    return raw && !raw.includes('localhost') && !raw.includes('127.0.0.1')
      ? raw
      : 'https://orceifacil.com.br'
  })

  const acceptedTerms = ref(false)
  const isLoggingIn = ref(false)

  async function onGoogleLoginClick() {
    if (!acceptedTerms.value) {
      notify('Aceite necessário', 'Você precisa aceitar os Termos de Uso e a Política de Privacidade para continuar.')
      return
    }

    isLoggingIn.value = true
    try {
      const result = await login()
      if (result === 'success') {
        await refreshSession()
        await navigateTo(redirect.value || '/dashboard')
      } else if (result === 'blocked') {
        notify('Pop-up bloqueado', 'Seu navegador bloqueou a janela de login do Google. Permita pop-ups para este site e tente novamente.')
      } else if (result === 'error') {
        notify('Erro ao entrar', 'Não foi possível concluir o login com o Google. Tente novamente.')
      }
    } finally {
      isLoggingIn.value = false
    }
  }

  watchEffect(() => {
    if (loggedIn.value) {
      navigateTo(redirect.value || '/dashboard')
    }
  })

  return {
    systemInfo,
    siteUrl,
    acceptedTerms,
    isLoggingIn,
    onGoogleLoginClick,
    Sparkles,
    ShieldCheck,
    Zap,
    ArrowRight,
    ArrowLeft,
    Loader2,
  }
}
