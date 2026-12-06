import type { ProfileDTO } from '../../../types'

export function useOnboardingPage() {
  const { data: profile } = useNuxtData<ProfileDTO>('profile')
  // Destino guardado pelo middleware quando o usuário foi empurrado para o
  // onboarding no meio de um fluxo (ex.: ?next=/planos?pack=...&checkout=1
  // vindo de um botão "Comprar" da landing).
  const { redirect } = usePostAuthRedirect()

  async function handleWizardFinish() {
    await refreshNuxtData('profile')
    // Sem destino, o primeiro passo depois do wizard é criar o primeiro
    // orçamento com o assistente de IA — não o painel vazio.
    await navigateTo(redirect.value || '/orcamentos?new=true')
  }

  return {
    profile,
    handleWizardFinish
  }
}
