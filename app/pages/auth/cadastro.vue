<script setup lang="ts">
import { useSignupPage } from '~/composables/pages/useSignupPage'

definePageMeta({
  layout: 'blank'
})

useHead({
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

const {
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
} = useSignupPage()
</script>

<template>
  <div class="min-h-screen flex flex-col md:flex-row bg-white dark:bg-gray-950">

    <!-- Lado Esquerdo: Formulário de Cadastro (Mobile e Desktop) -->
    <div class="flex-1 flex items-center justify-center p-6 md:p-12 relative z-10 bg-white dark:bg-gray-950">
      <div class="max-w-md w-full space-y-10">

        <!-- Voltar para a página principal -->
        <a :href="siteUrl" class="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400 hover:text-[#0870f8] transition-colors">
          <ArrowLeft class="w-4 h-4" /> Voltar para a página inicial
        </a>

        <!-- Logo e Boas-vindas -->
        <div class="flex flex-col items-center md:items-start text-center md:text-left gap-4">
          <a :href="siteUrl" aria-label="Orcei Fácil — voltar para a página inicial">
            <AppLogo size="lg" class="hover:opacity-90 transition-opacity cursor-pointer" />
          </a>
          <div class="space-y-2 mt-4">
            <h1 class="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Crie sua conta grátis</h1>
            <p class="text-gray-500 dark:text-gray-400 font-medium">Seu primeiro orçamento grátis, sem cartão de crédito.</p>
            <div class="flex flex-wrap justify-center md:justify-start gap-2 pt-1">
              <span class="inline-flex items-center px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold">1º orçamento grátis</span>
              <span class="inline-flex items-center px-3 py-1.5 rounded-full bg-[#e9f3ff] dark:bg-blue-950/40 border border-[#0870f8]/20 text-[#0870f8] dark:text-blue-300 text-xs font-bold">Sem cartão de crédito</span>
            </div>
          </div>
        </div>

        <!-- Botão de Cadastro Google (sempre liberado — o aceite é no clique) -->
        <div class="pt-4">
          <button
            type="button"
            :disabled="isSigningUp"
            :class="[
              'group relative w-full flex items-center justify-center gap-4 bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-700 py-4 rounded-2xl font-black transition-all duration-300 text-gray-700 dark:text-gray-200 overflow-hidden hover:border-blue-600 dark:hover:border-blue-500 hover:shadow-xl hover:shadow-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400',
              isSigningUp ? 'opacity-70 cursor-wait' : ''
            ]"
            @click="onGoogleSignupClick"
          >

            <Loader2 v-if="isSigningUp" class="w-5 h-5 relative z-10 animate-spin" />
            <img v-else src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" class="w-6 h-6 relative z-10" alt="Google" loading="lazy">
            <span class="relative z-10 text-lg">{{ isSigningUp ? 'Criando sua conta...' : 'Criar conta com Google' }}</span>
            <ArrowRight v-if="!isSigningUp" class="w-5 h-5 absolute right-6 opacity-0 -translate-x-4 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 relative z-10" />
          </button>
        </div>

        <!-- Aceite de Termos/Privacidade (no clique, sem checkbox travando o botão) -->
        <p class="text-xs text-gray-500 dark:text-gray-400 font-medium leading-relaxed text-center md:text-left">
          Ao continuar, você aceita os <NuxtLink to="/terms" target="_blank" class="text-blue-600 dark:text-blue-400 underline font-black">Termos de Uso</NuxtLink>
          e a <NuxtLink to="/privacy" target="_blank" class="text-blue-600 dark:text-blue-400 underline font-black">Política de Privacidade</NuxtLink>
          do {{ systemInfo?.landingPage?.appName || 'Orcei' }}.
        </p>

        <!-- Benefícios (visíveis também no celular — o painel lateral some abaixo de md) -->
        <ul class="md:hidden space-y-3 pt-2">
          <li class="flex items-center gap-3 text-sm font-medium text-gray-700 dark:text-gray-200">
            <span class="w-9 h-9 rounded-xl bg-[#e9f3ff] dark:bg-blue-950/60 flex items-center justify-center shrink-0"><Zap class="w-4 h-4 text-[#0870f8]" /></span>
            Orçamento com IA em 2 minutos
          </li>
          <li class="flex items-center gap-3 text-sm font-medium text-gray-700 dark:text-gray-200">
            <span class="w-9 h-9 rounded-xl bg-[#e9f3ff] dark:bg-blue-950/60 flex items-center justify-center shrink-0"><Send class="w-4 h-4 text-[#0870f8]" /></span>
            Envie por link e acompanhe a aprovação online
          </li>
          <li class="flex items-center gap-3 text-sm font-medium text-gray-700 dark:text-gray-200">
            <span class="w-9 h-9 rounded-xl bg-[#e9f3ff] dark:bg-blue-950/60 flex items-center justify-center shrink-0"><ShieldCheck class="w-4 h-4 text-emerald-600" /></span>
            Contrato automático incluso
          </li>
        </ul>

        <!-- Já tem conta? -->
        <p class="text-center text-sm text-gray-500 dark:text-gray-400 font-medium">
          Já tem conta?
          <NuxtLink :to="redirect ? { path: '/auth/login', query: { redirect } } : '/auth/login'" class="text-blue-600 dark:text-blue-400 font-black hover:underline">Entrar</NuxtLink>
        </p>
      </div>
    </div>

    <!-- Lado Direito: Painel Decorativo (Apenas Desktop) -->
    <div class="hidden md:flex flex-1 relative overflow-hidden bg-slate-900 relative overflow-hidden shadow-2xl relative before:absolute before:inset-0 before:bg-[linear-gradient(#ffffff0a_1px,_#0000_1px),_linear-gradient(90deg,_#ffffff0a_1px,_#0000_1px)] before:bg-[size:48px_48px] before:[mask-image:linear-gradient(#000,_#0000_90%)] before:[-webkit-mask-image:linear-gradient(#000,_#0000_90%)]">

      <!-- Conteúdo Visual -->
      <div class="relative z-10 flex flex-col justify-center items-center w-full p-12 text-center">
        <div class="max-w-lg space-y-12">

          <div class="inline-flex items-center gap-2 px-4 py-2 bg-white/5 backdrop-blur-lg border border-white/10 rounded-full text-indigo-300 text-xs font-black uppercase tracking-widest shadow-2xl">
            <Sparkles class="w-4 h-4 text-indigo-400 animate-pulse" />
            A Nova Era das Vendas
          </div>

          <h2 class="text-4xl lg:text-5xl font-black text-white leading-tight tracking-tight">
            Seus orçamentos criados <br /> em segundos com a <span class="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">Poderosa IA</span>
          </h2>

          <p class="text-indigo-200 text-sm font-medium">Primeiro orçamento grátis — sem cartão de crédito.</p>

          <div class="grid grid-cols-2 gap-6 pt-8">
            <div class="bg-white/5 backdrop-blur-md border border-white/10 p-6 rounded-[2rem] flex flex-col items-center gap-3 hover:bg-white/10 transition-colors">
              <Zap class="w-8 h-8 text-yellow-400" />
              <span class="text-white font-bold text-sm">Ultra Rápido</span>
            </div>
            <div class="bg-white/5 backdrop-blur-md border border-white/10 p-6 rounded-[2rem] flex flex-col items-center gap-3 hover:bg-white/10 transition-colors">
              <ShieldCheck class="w-8 h-8 text-green-400" />
              <span class="text-white font-bold text-sm">Fechamento Seguro</span>
            </div>
          </div>

        </div>
      </div>
    </div>

  </div>
</template>
