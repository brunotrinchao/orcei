<script setup lang="ts">
import { MessageCircle, X, Send, Headset, Loader2 } from 'lucide-vue-next'

interface ChatMessage {
  sender: 'user' | 'agent' | 'admin'
  text: string
  createdAt?: string
}

const { loggedIn, session } = useUserSession()
const route = useRoute()

// Só aparece logado e dentro do app (fora da landing, login e cadastro).
const APP_ROUTES = ['/dashboard', '/clientes', '/catalogo', '/orcamentos', '/agenda', '/relatorios', '/configuracoes', '/planos', '/admin']
const visible = computed(
  () => loggedIn.value && APP_ROUTES.some((p) => route.path === p || route.path.startsWith(`${p}/`))
)

const isOpen = ref(false)
const messages = ref<ChatMessage[]>([])
const input = ref('')
const sending = ref(false)
const loadingHistory = ref(false)
const ticketStatus = ref<string | null>(null)
const loaded = ref(false)
const bodyRef = ref<HTMLElement | null>(null)

const senderLabel = (sender: ChatMessage['sender']) =>
  sender === 'user' ? 'Você' : sender === 'admin' ? 'Equipe OrceiFácil' : 'Assistente OrceiFácil'

function scrollBottom() {
  nextTick(() => {
    if (bodyRef.value) bodyRef.value.scrollTop = bodyRef.value.scrollHeight
  })
}

async function loadHistory() {
  if (loaded.value || loadingHistory.value) return
  loadingHistory.value = true
  try {
    const res = await $fetch<{ ticket: { status: string; messages: ChatMessage[] } | null }>('/api/support/chat')
    if (res.ticket) {
      ticketStatus.value = res.ticket.status
      messages.value = res.ticket.messages
    }
  } catch {
    // Histórico indisponível: o chat continua funcionando para enviar.
  } finally {
    loaded.value = true
    loadingHistory.value = false
    scrollBottom()
  }
}

async function toggle() {
  isOpen.value = !isOpen.value
  if (isOpen.value) await loadHistory()
}

// O widget fica montado durante toda a navegação SPA, então o histórico
// precisa ser invalidado quando o usuário da sessão muda (personificação,
// fim de personificação ou troca de conta): sem isso, a conversa do usuário
// anterior continuaria visível na sessão do novo usuário.
watch(
  () => session.value?.user?.id,
  async () => {
    messages.value = []
    ticketStatus.value = null
    loaded.value = false
    if (isOpen.value) await loadHistory()
  },
)

async function send(text?: string) {
  const message = (text ?? input.value).trim()
  if (!message || sending.value) return
  input.value = ''
  messages.value.push({ sender: 'user', text: message })
  sending.value = true
  scrollBottom()
  try {
    const res = await $fetch<{ ticketId: string; reply: string; resolved: boolean; status: string }>('/api/support/chat', {
      method: 'POST',
      body: { message },
    })
    ticketStatus.value = res.status
    messages.value.push({ sender: 'agent', text: res.reply })
  } catch {
    messages.value.push({
      sender: 'agent',
      text: 'Não consegui enviar sua mensagem agora. Tente novamente em instantes — ou escreva para contato@orceifacil.com.br.',
    })
  } finally {
    sending.value = false
    scrollBottom()
  }
}

function askHuman() {
  send('Quero falar com um atendente, por favor.')
}
</script>

<template>
  <div v-if="visible" class="fixed bottom-5 right-5 z-[100] flex flex-col items-end gap-3">
    <!-- Painel do chat -->
    <div
      v-if="isOpen"
      class="w-[calc(100vw-2.5rem)] max-w-[380px] h-[520px] max-h-[calc(100vh-7rem)] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-gray-800 flex flex-col overflow-hidden"
    >
      <div class="flex items-center justify-between px-4 py-3 bg-blue-600 text-white shrink-0">
        <div>
          <p class="font-bold text-sm">Suporte OrceiFácil</p>
          <p class="text-[11px] text-blue-100">Atendimento 24h — respondemos por aqui mesmo</p>
        </div>
        <button @click="toggle" class="p-1 rounded-lg hover:bg-blue-500" aria-label="Fechar chat">
          <X class="w-5 h-5" />
        </button>
      </div>

      <div ref="bodyRef" class="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-slate-50 dark:bg-gray-950">
        <div v-if="loadingHistory" class="flex justify-center py-6">
          <Loader2 class="w-5 h-5 animate-spin text-slate-400" />
        </div>
        <div
          v-if="!loadingHistory && messages.length === 0"
          class="text-center text-sm text-slate-500 dark:text-gray-400 py-6 px-2"
        >
          <p class="font-semibold text-slate-700 dark:text-gray-200">Olá! Como posso ajudar?</p>
          <p class="mt-1">Pergunte sobre orçamentos, créditos, login ou qualquer problema no app.</p>
        </div>

        <div v-for="(m, i) in messages" :key="i" class="flex flex-col" :class="m.sender === 'user' ? 'items-end' : 'items-start'">
          <span class="text-[10px] font-bold text-slate-400 mb-1 px-1">{{ senderLabel(m.sender) }}</span>
          <div
            class="max-w-[85%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words"
            :class="
              m.sender === 'user'
                ? 'bg-blue-600 text-white rounded-br-sm'
                : 'bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 border border-slate-200 dark:border-gray-700 rounded-bl-sm'
            "
          >
            {{ m.text }}
          </div>
        </div>

        <div v-if="sending" class="flex items-start">
          <div class="px-3 py-2 rounded-2xl rounded-bl-sm bg-white dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-sm text-slate-400">
            Digitando…
          </div>
        </div>
      </div>

      <div class="p-3 border-t border-slate-200 dark:border-gray-800 shrink-0 space-y-2">
        <button
          v-if="ticketStatus !== 'aberto' && ticketStatus !== 'em_andamento'"
          @click="askHuman"
          class="w-full flex items-center justify-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 rounded-xl py-2 hover:bg-blue-50 dark:hover:bg-blue-950/40"
        >
          <Headset class="w-4 h-4" /> Falar com um atendente
        </button>
        <form class="flex gap-2" @submit.prevent="send()">
          <input
            v-model="input"
            type="text"
            placeholder="Digite sua mensagem…"
            maxlength="2000"
            class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            :disabled="sending || !input.trim()"
            class="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-blue-600 text-white disabled:opacity-40"
            aria-label="Enviar mensagem"
          >
            <Send class="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>

    <!-- Botão flutuante -->
    <button
      @click="toggle"
      class="w-14 h-14 rounded-full bg-blue-600 text-white shadow-xl flex items-center justify-center hover:bg-blue-700 transition-colors"
      :aria-label="isOpen ? 'Fechar suporte' : 'Abrir suporte'"
    >
      <X v-if="isOpen" class="w-6 h-6" />
      <MessageCircle v-else class="w-6 h-6" />
    </button>
  </div>
</template>
