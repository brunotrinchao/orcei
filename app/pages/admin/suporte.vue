<script setup lang="ts">
import { Headset, Send, Search, Inbox, X } from 'lucide-vue-next'
import { DialogTitle, DialogDescription } from 'radix-vue'
import {
  useSupportAdminPage,
  SUPPORT_STATUS_LABELS,
  SUPPORT_CATEGORY_LABELS,
  SUPPORT_PRIORITY_LABELS,
} from '~/composables/pages/useSupportAdminPage'

const {
  statusFilter,
  search,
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
} = useSupportAdminPage()

const drawerOpen = ref(false)

const statusOptions = [
  { label: 'Aberto', value: 'aberto' },
  { label: 'Em andamento', value: 'em_andamento' },
  { label: 'Resolvido', value: 'resolvido' },
]

const statusBadgeVariant = (status: string): 'error' | 'warning' | 'success' =>
  status === 'aberto' ? 'error' : status === 'em_andamento' ? 'warning' : 'success'

const priorityBadgeVariant = (priority: string): 'error' | 'warning' | 'default' =>
  priority === 'alta' ? 'error' : priority === 'media' ? 'warning' : 'default'

async function openTicket(id: string) {
  drawerOpen.value = true
  detail.value = null
  await selectTicket(id)
}

watch(drawerOpen, (isOpen) => {
  if (!isOpen) {
    selectedId.value = null
    detail.value = null
  }
})
</script>

<template>
  <div class="max-w-7xl mx-auto space-y-6">
    <PageHeader
      title="Suporte ao Cliente"
      subtitle="Fila de tickets criados pelo chat de suporte. Resolva um a um — a resposta vai para o cliente por e-mail e aparece no chat dele."
    />

    <!-- Contadores -->
    <div class="grid grid-cols-3 gap-3">
      <button
        v-for="s in (['aberto', 'em_andamento', 'resolvido'] as const)"
        :key="s"
        class="rounded-2xl border border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 text-left hover:border-blue-300"
        :class="statusFilter === s ? 'ring-2 ring-blue-500' : ''"
        @click="statusFilter = statusFilter === s ? '' : s; applyFilters()"
      >
        <p class="text-2xl font-black">{{ counts[s] || 0 }}</p>
        <p class="text-xs font-bold text-slate-500">{{ SUPPORT_STATUS_LABELS[s] }}</p>
      </button>
    </div>

    <!-- Filtros -->
    <div class="flex flex-col sm:flex-row gap-3 sm:items-start">
      <BaseSelect
        v-model="statusFilter"
        :options="statusOptions"
        placeholder="Todos os status"
        size="sm"
        class="w-full sm:w-60"
        @update:model-value="applyFilters()"
      />
      <BaseInput
        v-model="search"
        :icon="Search"
        type="text"
        placeholder="Buscar por cliente, e-mail ou resumo…"
        size="sm"
        class="flex-1"
        @keyup.enter="applyFilters()"
      />
      <BaseButton variant="secondary" size="sm" @click="applyFilters()">Buscar</BaseButton>
    </div>

    <!-- Lista (largura total) -->
    <div class="space-y-3">
      <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">{{ total }} ticket(s)</p>
      <div v-if="pending" class="space-y-3">
        <BaseSkeleton v-for="i in 3" :key="i" height="92px" custom-class="w-full" />
      </div>
      <div v-else-if="!tickets.length" class="rounded-2xl border border-dashed border-slate-300 dark:border-gray-700 p-10 text-center text-sm text-slate-500">
        <Inbox class="w-8 h-8 mx-auto mb-2 text-slate-300" />
        Nenhum ticket por aqui. Quando um cliente precisar de ajuda, ele aparece nesta fila.
      </div>
      <button
        v-for="t in tickets"
        :key="t.id"
        class="w-full text-left rounded-2xl border p-4 bg-white dark:bg-gray-900 hover:border-blue-300 transition-colors"
        :class="selectedId === t.id ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 dark:border-gray-800'"
        @click="openTicket(t.id)"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-bold text-sm line-clamp-2">{{ t.summary || '(sem resumo)' }}</p>
          <BaseBadge :variant="priorityBadgeVariant(t.priority)" size="sm" rounded="full" class="shrink-0">
            {{ SUPPORT_PRIORITY_LABELS[t.priority] }}
          </BaseBadge>
        </div>
        <p class="text-xs text-slate-500 mt-1">{{ t.userName }} · {{ t.userEmail }} · {{ t.userPlan || 'gratuito' }}</p>
        <div class="flex flex-wrap items-center gap-2 mt-2">
          <BaseBadge :variant="statusBadgeVariant(t.status)" size="sm" rounded="full">
            {{ SUPPORT_STATUS_LABELS[t.status] }}
          </BaseBadge>
          <span class="text-[11px] text-slate-400">{{ SUPPORT_CATEGORY_LABELS[t.category] }} · {{ t.messagesCount }} msg · {{ formatDate(t.updatedAt) }}</span>
        </div>
      </button>
    </div>

    <!-- Conversa do ticket -->
    <BaseDrawer v-model:open="drawerOpen" position="right" size="xl">
      <template #header>
        <div class="flex items-start justify-between gap-3 p-4 sm:px-6 sm:py-5 bg-white dark:bg-gray-950 border-b border-slate-200/80 dark:border-gray-800">
          <DialogTitle class="sr-only">{{ detail?.summary || 'Conversa do ticket' }}</DialogTitle>
          <DialogDescription class="sr-only">
            {{ detail ? `Conversa com ${detail.userName} (${detail.userEmail})` : 'Conversa do ticket de suporte' }}
          </DialogDescription>
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-bold text-gray-900 dark:text-gray-50">{{ detail?.summary || '(sem resumo)' }}</h3>
              <BaseBadge v-if="detail" :variant="statusBadgeVariant(detail.status)" size="sm" rounded="full" class="shrink-0">
                {{ SUPPORT_STATUS_LABELS[detail.status] }}
              </BaseBadge>
            </div>
            <p v-if="detail" class="text-xs text-slate-500 mt-1">
              {{ detail.userName }} · {{ detail.userEmail }} · {{ detail.userPlan || 'gratuito' }} ·
              {{ SUPPORT_CATEGORY_LABELS[detail.category] }} · aberto em {{ formatDate(detail.createdAt) }}
              <span v-if="detail.resolvedBy"> · resolvido pelo {{ detail.resolvedBy === 'agente' ? 'agente (IA)' : 'admin' }}</span>
            </p>
          </div>
          <button
            type="button"
            class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-slate-100 dark:hover:bg-gray-800 transition-all cursor-pointer"
            aria-label="Fechar conversa"
            @click="drawerOpen = false"
          >
            <X class="w-5 h-5" />
          </button>
        </div>
      </template>

      <div v-if="loadingDetail" class="space-y-3">
        <BaseSkeleton height="20px" custom-class="w-3/4" />
        <BaseSkeleton height="72px" custom-class="w-full" />
        <BaseSkeleton height="72px" custom-class="w-11/12" />
        <BaseSkeleton height="72px" custom-class="w-full" />
      </div>
      <div v-else-if="!detail" class="text-center text-sm text-slate-500 py-10">
        <Headset class="w-8 h-8 mx-auto mb-2 text-slate-300" />
        Não foi possível carregar esta conversa. Feche e tente abrir o ticket novamente.
      </div>
      <div v-else class="space-y-3">
        <div
          v-for="(m, i) in detail.messages"
          :key="i"
          class="flex flex-col"
          :class="m.sender === 'admin' ? 'items-end' : 'items-start'"
        >
          <span class="text-[10px] font-bold text-slate-400 mb-1">
            {{ m.sender === 'user' ? detail.userName : m.sender === 'admin' ? 'Você (admin)' : 'Agente (IA)' }}
            · {{ formatDate(m.createdAt) }}
          </span>
          <div
            class="max-w-[90%] px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words"
            :class="
              m.sender === 'admin'
                ? 'bg-blue-600 text-white rounded-br-sm'
                : m.sender === 'user'
                  ? 'bg-slate-100 dark:bg-gray-800 rounded-bl-sm'
                  : 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-bl-sm'
            "
          >
            {{ m.text }}
          </div>
        </div>
      </div>

      <template #footer v-if="detail">
        <div class="w-full space-y-2">
          <BaseTextarea
            v-model="replyText"
            :rows="3"
            :max-length="2000"
            placeholder="Escreva a resposta ao cliente…"
          />
          <div class="flex flex-wrap gap-2">
            <BaseButton variant="primary" size="sm" :disabled="!replyText.trim()" :loading="sendingReply" @click="sendReply()">
              <Send class="w-4 h-4 mr-2" /> Responder
            </BaseButton>
            <BaseButton
              v-if="detail.status !== 'resolvido'"
              variant="secondary"
              size="sm"
              :loading="savingStatus"
              @click="changeStatus('resolvido')"
            >
              Marcar como resolvido
            </BaseButton>
            <BaseButton
              v-if="detail.status === 'resolvido'"
              variant="secondary"
              size="sm"
              :loading="savingStatus"
              @click="changeStatus('aberto')"
            >
              Reabrir ticket
            </BaseButton>
          </div>
          <p class="text-[11px] text-slate-400">A resposta é enviada por e-mail ao cliente e aparece no chat dele dentro do app.</p>
        </div>
      </template>
    </BaseDrawer>
  </div>
</template>
