export interface SupportTicketListItem {
  id: string
  userName: string
  userEmail: string
  userPlan: string | null
  status: 'aberto' | 'em_andamento' | 'resolvido'
  category: string
  priority: 'baixa' | 'media' | 'alta'
  summary: string
  resolvedBy: 'agente' | 'admin' | null
  messagesCount: number
  lastMessageAt: string
  createdAt: string
  updatedAt: string
}

export interface SupportTicketDetail extends SupportTicketListItem {
  messages: Array<{ sender: 'user' | 'agent' | 'admin'; text: string; createdAt: string }>
}

export const SUPPORT_STATUS_LABELS: Record<string, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
}

export const SUPPORT_CATEGORY_LABELS: Record<string, string> = {
  orcamento: 'Orçamento',
  pagamento_creditos: 'Pagamento / Créditos',
  login_acesso: 'Login / Acesso',
  assinatura: 'Assinatura',
  conta: 'Conta',
  outro: 'Outro',
}

export const SUPPORT_PRIORITY_LABELS: Record<string, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
}

export function useSupportAdminPage() {
  const { user } = useUserSession()
  const { success, error } = useToast()

  if (process.client && user.value?.role !== 'admin') {
    navigateTo('/dashboard')
  }

  const statusFilter = ref('')
  const search = ref('')
  const page = ref(1)
  const selectedId = ref<string | null>(null)
  const detail = ref<SupportTicketDetail | null>(null)
  const loadingDetail = ref(false)
  const replyText = ref('')
  const sendingReply = ref(false)
  const savingStatus = ref(false)

  const listUrl = computed(() => {
    const params = new URLSearchParams({
      page: String(page.value),
      limit: '20',
      status: statusFilter.value,
      search: search.value,
    })
    return `/api/admin/support/tickets?${params.toString()}`
  })

  const { data, pending, refresh } = useFetch<{
    tickets: SupportTicketListItem[]
    total: number
    page: number
    limit: number
    counts: Record<string, number>
  }>(listUrl, { key: 'admin-support-tickets' })

  const tickets = computed(() => data.value?.tickets || [])
  const total = computed(() => data.value?.total || 0)
  const counts = computed(() => data.value?.counts || { aberto: 0, em_andamento: 0, resolvido: 0 })

  function applyFilters() {
    page.value = 1
    selectedId.value = null
    detail.value = null
    refresh()
  }

  async function selectTicket(id: string) {
    selectedId.value = id
    loadingDetail.value = true
    try {
      const res = await $fetch<{ ticket: SupportTicketDetail }>(`/api/admin/support/tickets/${id}`)
      detail.value = res.ticket
      replyText.value = ''
    } catch {
      error('Não foi possível abrir o ticket.')
      detail.value = null
    } finally {
      loadingDetail.value = false
    }
  }

  async function sendReply() {
    const text = replyText.value.trim()
    if (!text || !selectedId.value || sendingReply.value) return
    sendingReply.value = true
    try {
      await $fetch(`/api/admin/support/tickets/${selectedId.value}/reply`, {
        method: 'POST',
        body: { text },
      })
      replyText.value = ''
      success('Resposta enviada ao cliente.')
      await selectTicket(selectedId.value)
      await refresh()
    } catch {
      error('Falha ao enviar a resposta.')
    } finally {
      sendingReply.value = false
    }
  }

  async function changeStatus(status: string) {
    if (!selectedId.value || savingStatus.value) return
    savingStatus.value = true
    try {
      await $fetch(`/api/admin/support/tickets/${selectedId.value}`, {
        method: 'PATCH',
        body: { status },
      })
      success(`Ticket marcado como "${SUPPORT_STATUS_LABELS[status]}".`)
      await selectTicket(selectedId.value)
      await refresh()
    } catch {
      error('Falha ao atualizar o status.')
    } finally {
      savingStatus.value = false
    }
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return {
    statusFilter,
    search,
    page,
    tickets,
    total,
    counts,
    pending,
    selectedId,
    detail,
    loadingDetail,
    replyText,
    sendingReply,
    savingStatus,
    applyFilters,
    selectTicket,
    sendReply,
    changeStatus,
    formatDate,
  }
}
