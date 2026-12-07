<script setup lang="ts">
import { Headset, Send, Search, Loader2, Inbox } from 'lucide-vue-next'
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

const statusBadge = (status: string) =>
  status === 'aberto'
    ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
    : status === 'em_andamento'
      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'

const priorityBadge = (priority: string) =>
  priority === 'alta'
    ? 'bg-red-600 text-white'
    : priority === 'media'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
      : 'bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-gray-300'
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
    <div class="flex flex-col sm:flex-row gap-3">
      <select
        v-model="statusFilter"
        class="px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm"
        @change="applyFilters()"
      >
        <option value="">Todos os status</option>
        <option value="aberto">Aberto</option>
        <option value="em_andamento">Em andamento</option>
        <option value="resolvido">Resolvido</option>
      </select>
      <div class="relative flex-1">
        <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          v-model="search"
          type="text"
          placeholder="Buscar por cliente, e-mail ou resumo…"
          class="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          @keyup.enter="applyFilters()"
        />
      </div>
      <BaseButton variant="secondary" size="sm" @click="applyFilters()">Buscar</BaseButton>
    </div>

    <div class="grid lg:grid-cols-2 gap-6 items-start">
      <!-- Lista -->
      <div class="space-y-3">
        <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">{{ total }} ticket(s)</p>
        <div v-if="pending" class="flex justify-center py-10">
          <Loader2 class="w-6 h-6 animate-spin text-slate-400" />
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
          @click="selectTicket(t.id)"
        >
          <div class="flex items-start justify-between gap-2">
            <p class="font-bold text-sm line-clamp-2">{{ t.summary || '(sem resumo)' }}</p>
            <span class="shrink-0 text-[10px] font-black px-2 py-1 rounded-full" :class="priorityBadge(t.priority)">
              {{ SUPPORT_PRIORITY_LABELS[t.priority] }}
            </span>
          </div>
          <p class="text-xs text-slate-500 mt-1">{{ t.userName }} · {{ t.userEmail }} · {{ t.userPlan || 'gratuito' }}</p>
          <div class="flex flex-wrap items-center gap-2 mt-2">
            <span class="text-[10px] font-black px-2 py-1 rounded-full" :class="statusBadge(t.status)">
              {{ SUPPORT_STATUS_LABELS[t.status] }}
            </span>
            <span class="text-[11px] text-slate-400">{{ SUPPORT_CATEGORY_LABELS[t.category] }} · {{ t.messagesCount }} msg · {{ formatDate(t.updatedAt) }}</span>
          </div>
        </button>
      </div>

      <!-- Detalhe -->
      <div class="rounded-2xl border border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 lg:sticky lg:top-4">
        <div v-if="loadingDetail" class="flex justify-center py-10">
          <Loader2 class="w-6 h-6 animate-spin text-slate-400" />
        </div>
        <div v-else-if="!detail" class="text-center text-sm text-slate-500 py-10">
          <Headset class="w-8 h-8 mx-auto mb-2 text-slate-300" />
          Selecione um ticket na lista para ver a conversa e responder.
        </div>
        <div v-else class="space-y-4">
          <div>
            <div class="flex items-start justify-between gap-2">
              <h2 class="font-bold">{{ detail.summary || '(sem resumo)' }}</h2>
              <span class="shrink-0 text-[10px] font-black px-2 py-1 rounded-full" :class="statusBadge(detail.status)">
                {{ SUPPORT_STATUS_LABELS[detail.status] }}
              </span>
            </div>
            <p class="text-xs text-slate-500 mt-1">
              {{ detail.userName }} · {{ detail.userEmail }} · {{ detail.userPlan || 'gratuito' }} ·
              {{ SUPPORT_CATEGORY_LABELS[detail.category] }} · aberto em {{ formatDate(detail.createdAt) }}
              <span v-if="detail.resolvedBy"> · resolvido pelo {{ detail.resolvedBy === 'agente' ? 'agente (IA)' : 'admin' }}</span>
            </p>
          </div>

          <div class="max-h-[380px] overflow-y-auto space-y-3 pr-1">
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

          <div class="space-y-2 pt-2 border-t border-slate-100 dark:border-gray-800">
            <textarea
              v-model="replyText"
              rows="3"
              maxlength="2000"
              placeholder="Escreva a resposta ao cliente…"
              class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div class="flex flex-wrap gap-2">
              <BaseButton variant="primary" size="sm" :disabled="sendingReply || !replyText.trim()" @click="sendReply()">
                <Send class="w-4 h-4 mr-2" /> Responder
              </BaseButton>
              <BaseButton
                v-if="detail.status !== 'resolvido'"
                variant="secondary"
                size="sm"
                :disabled="savingStatus"
                @click="changeStatus('resolvido')"
              >
                Marcar como resolvido
              </BaseButton>
              <BaseButton
                v-if="detail.status === 'resolvido'"
                variant="secondary"
                size="sm"
                :disabled="savingStatus"
                @click="changeStatus('aberto')"
              >
                Reabrir ticket
              </BaseButton>
            </div>
            <p class="text-[11px] text-slate-400">A resposta é enviada por e-mail ao cliente e aparece no chat dele dentro do app.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
