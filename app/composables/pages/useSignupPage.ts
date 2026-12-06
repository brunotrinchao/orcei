import { ref, computed, watchEffect } from 'vue'
import { Sparkles, ShieldCheck, Zap, ArrowRight, ArrowLeft, Loader2, Send } from 'lucide-vue-next'

/**
 * Página de cadastro (/auth/cadastro) — espelha useLoginPage, com duas
 * diferenças de produto, aprovadas pelo Bruno em 06/12/2026:
 * 1. Não há checkbox de termos travando o botão: o aceite acontece no
 *    clique ("Ao continuar, você aceita os Termos..."), como na página.
 * 2. Depois do Google, conta nova vai para o onboarding (primeiro passo) ou
 *    para o destino explícito (?redirect=), nunca para um painel vazio.
 * O login com Google em si é o mesmo popup de useGoogleLogin — o perfil é
 * criado na primeira vez em server/api/auth/google.get.ts.
 */
export function useSignupPage() {
  const { loggedIn, fetch: refreshSession } = useUserSession()
  const { data: systemInfo } = useFetch<any>('/api/system/status', { key: 'system-status' })
  const { notify } = useAlerts()
  const { login } = useGoogleLogin()
  const { redirect } = usePostAuthRedirect()
  const config = useRuntimeConfig()

  // Link de volta para a página principal. O siteUrl do runtime pode vir
  // como localhost quando a variável não está configurada no ambiente —
  // nesse caso usa o endereço público.
  const siteUrl = computed(() => {
    const raw = (config.public.siteUrl as string) || ''
    return raw && !raw.includes('localhost') && !raw.includes('127.0.0.1')
      ? raw
      : 'https://orceifacil.com.br'
  })

  const isSigningUp = ref(false)

  async function onGoogleSignupClick() {
    if (isSigningUp.value) return

    isSigningUp.value = true
    try {
      const result = await login()
      if (result === 'success') {
        await refreshSession()
        // Sem destino explícito, o wizard de onboarding é o primeiro passo
        // (o middleware empurra para lá de qualquer forma). Com destino
        // (ex.: /planos?pack=...&checkout=1), o middleware o guarda em
        // ?next= até o fim do wizard — a intenção de compra não se perde.
        await navigateTo(redirect.value || '/onboarding')
      } else if (result === 'blocked') {
        notify('Pop-up bloqueado', 'Seu navegador bloqueou a janela de login do Google. Permita pop-ups para este site e tente novamente.')
      } else if (result === 'error') {
        notify('Erro ao criar conta', 'Não foi possível concluir o cadastro com o Google. Tente novamente.')
      }
      // 'cancelled': o usuário fechou a janela — sem aviso, ele só não criou a conta.
    } finally {
      isSigningUp.value = false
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
    redirect,
    isSigningUp,
    onGoogleSignupClick,
    Sparkles,
    ShieldCheck,
    Zap,
    ArrowRight,
    ArrowLeft,
    Loader2,
    Send,
  }
}
