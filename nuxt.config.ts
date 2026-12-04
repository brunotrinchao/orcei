// https://nuxt.com/docs/api/configuration/nuxt-config
// Sentry: eventos e upload de sourcemaps apenas em produção. O plugin Sentry
// (vite) lê SENTRY_AUTH_TOKEN direto do processo, então o token é removido
// aqui para builds fora de produção não dispararem upload.
if (process.env.APP_ENVIRONMENT !== 'production') {
  delete process.env.SENTRY_AUTH_TOKEN
}

export default defineNuxtConfig({
  modules: ['nuxt-auth-utils', '@nuxtjs/tailwindcss', '@vueuse/nuxt', '@nuxtjs/cloudinary', '@vercel/speed-insights', '@sentry/nuxt/module', 'nuxt-simple-sitemap', '@vercel/analytics'],

  // Usado pelo nuxt-simple-sitemap v4 para compor URLs absolutas
  site: {
    url: process.env.NUXT_PUBLIC_SITE_URL || 'https://orceifacil.com.br',
    name: 'Orcei Fácil',
  },

  css: ['driver.js/dist/driver.css', '~/assets/css/tokens.css', '~/assets/css/dark.css', '~/assets/css/landing.css'],

  imports: {
    dirs: ['composables/onboarding']
  },

  cloudinary: {
    cloudName: process.env.CLOUDINARY_NAME || process.env.NUXT_CLOUDINARY_CLOUD_NAME,
  },

  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      title: process.env.APP_NAME || 'Orcei Fácil',
      htmlAttrs: {
        lang: 'pt-BR' // Otimização técnica de SEO e acessibilidade
      },
      script: [
        {
          children: `
            (function() {
              try {
                var theme = localStorage.getItem('orcei-dark-mode');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                var isDark = theme === 'true' || theme === 'dark' || ((!theme || theme === 'auto') && prefersDark);
                if (isDark) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.style.colorScheme = 'dark';
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.style.colorScheme = 'light';
                }
              } catch (e) {}
            })();
          `,
          type: 'text/javascript'
        }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap' },
        { rel: 'icon', type: 'image/x-icon', href: '/images/favicon/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/images/favicon/favicon-96x96.png' },
        { rel: 'icon', type: 'image/svg+xml', href: '/images/favicon/favicon.svg' },
        { rel: 'shortcut icon', href: '/images/favicon/favicon.ico' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/images/favicon/apple-touch-icon.png' },
        { rel: 'manifest', href: '/images/favicon/site.webmanifest' }
      ],
      meta: [
        { name: 'apple-mobile-web-app-title', content: process.env.APP_NAME || 'Orcei Fácil' },
        { name: 'theme-color', content: '#020617' } // Cor do fundo Slate 950
      ]
    }
  },

  future: {
    compatibilityVersion: 4
  },

  build: {
    transpile: ['@nuxtjs/cloudinary']
  },

  vite: {
    build: {
      chunkSizeWarningLimit: 1500
    },
    optimizeDeps: {
      include: [
        '@fullcalendar/core/locales/pt-br',
        '@fullcalendar/daygrid',
        '@fullcalendar/interaction',
        '@fullcalendar/timegrid',
        '@fullcalendar/vue3',
        '@vue/devtools-core',
        '@vue/devtools-kit',
        '@nuxtjs/cloudinary',
        'lucide-vue-next',
        'radix-vue',
        'imask',
        'vue-imask',
        'vue-advanced-cropper',
        '@tiptap/vue-3',
        '@tiptap/starter-kit',
        '@tiptap/extension-underline',
        '@tiptap/extension-link',
        'markdown-it',
        'date-fns',
        'date-fns/locale',
        'pusher-js',
        'papaparse',
        'driver.js',
        'chart.js',
        'vue-chartjs'
      ]
    }
  },

  typescript: {
    strict: true
  },

  runtimeConfig: {
    mongodbUri: process.env.MONGODB_URI,
    googleClientId: process.env.NUXT_OAUTH_GOOGLE_CLIENT_ID,
    googleClientSecret: process.env.NUXT_OAUTH_GOOGLE_CLIENT_SECRET,
    geminiApiKey: process.env.GEMINI_API_KEY,
    // Cadeia de fallback de IA (DeepSeek → Gemini → Cloudflare → OpenRouter,
    // ver server/services/AIService.ts): cada provedor liga/desliga por env
    // var própria. DeepSeek é opt-in (default desligado, custo real); os
    // outros 3 são opt-out (default ligado, comportamento já existente antes
    // desta flag existir) — só desliga se a env var for explicitamente 'false'.
    useDeepseek: process.env.USE_DEEPSEEK !== (process.env.APP_ENVIRONMENT != 'production' ? 'false' : 'true'),
    useGemini: process.env.USE_GEMINI !== 'false',
    useCloudflare: process.env.USE_CLOUDFLARE !== 'false',
    useOpenrouter: process.env.USE_OPENROUTER !== 'false',
    deepseekApiKey: process.env.DEEPSEEK_API_KEY,
    deepseekModel: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    stripeSecretKey: process.env.STRIPE_SECRET_KEY,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    assinafyApiKey: process.env.ASSINAFY_API_KEY || '',
    // Segredo do webhook Assinafy (ASSINAFY_WEBHOOK_SECRET): o valor
    // `whsec_...` gerado no painel da Assinafy (Integrações > Webhooks,
    // com "Assinar webhooks" ligado). A verificação usa Standard Webhooks
    // (ver server/utils/assinafy-webhook.ts). O webhook rejeita (401)
    // qualquer chamada sem ele — configure o mesmo valor no painel e no
    // .env/Vercel antes de ativar este endpoint em produção.
    assinafyWebhookSecret: process.env.ASSINAFY_WEBHOOK_SECRET || '',
    assinafyEnvironment: process.env.ASSINAFY_ENV || 'sandbox',
    assinafyBaseUrl: process.env.ASSINAFY_BASE_URL || 'https://api.assinafy.com.br/v1',
    assinafyAccountId:process.env.ASSINAFY_ACCOUNT_ID || '',
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,
    cloudinaryName: process.env.CLOUDINARY_NAME,
    appName: process.env.APP_NAME || 'Orcei Fácil',
    appDocumentLogo: process.env.APP_DOCUMENT_LOGO,
    appEnv: process.env.APP_ENVIRONMENT || 'development',
    resendTemplateProposal: process.env.RESEND_TEMPLATE_PROPOSAL || 'proposta',
    resendTemplateWelcome: process.env.RESEND_TEMPLATE_WELLCOME || 'bem-vindo',
    resendTemplateBackup: process.env.RESEND_TEMPLATE_BACKUP || 'backup',
    resendTemplateAssignPlan: process.env.RESEND_TEMPLATE_ASSING_PLAN || 'ativar-plano',
    resendTemplateBuyCredit: process.env.RESEND_TEMPLATE_BUY_CREDIT || 'comprar-credito',
    resendTemplateCancelPlan: process.env.RESEND_TEMPLATE_CANCEL_PLAN || 'cancelar-plano',
    resendWebhookSecret: process.env.RESEND_WEBHOOK_SECRET,
    cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    cloudflareApiKey: process.env.CLOUDFLARE_API_KEY,
    cloudflareAiModel: process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-2-7b-chat-int8',
    cloudflareFallbackRegex: process.env.CLOUDFLARE_FALLBACK_REGEX,
    openrouterApiKey: process.env.OPENROUTER_API_KEY,
    openrouterModel: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.1-8b-instruct:free',
    qstashToken: process.env.QSTASH_TOKEN || process.env.NUXT_QSTASH_TOKEN,
    qstashCurrentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY || process.env.NUXT_QSTASH_CURRENT_SIGNING_KEY,
    qstashNextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY || process.env.NUXT_QSTASH_NEXT_SIGNING_KEY,
    pusherAppId: process.env.PUSHER_APP_ID,
    pusherKey: process.env.PUSHER_KEY,
    pusherSecret: process.env.PUSHER_SECRET,
    aiMaxProposalWizardPrompt: Number(process.env.AI_MAX_PROPOSAL_WIZARD_PROMPT) || 1000,
    aiMaxClientExtractRawText: Number(process.env.AI_MAX_CLIENT_EXTRACT_RAW_TEXT) || 1500,
    aiMaxCatalogSuggestContext: Number(process.env.AI_MAX_CATALOG_SUGGEST_CONTEXT) || 500,
    aiMaxCatalogSuggestName: Number(process.env.AI_MAX_CATALOG_SUGGEST_NAME) || 150,
    aiMaxGenerateItemDescription: Number(process.env.AI_MAX_GENERATE_ITEM_DESCRIPTION) || 300,
    public: {
      aiMaxProposalWizardPrompt: Number(process.env.AI_MAX_PROPOSAL_WIZARD_PROMPT) || 1000,
      aiMaxClientExtractRawText: Number(process.env.AI_MAX_CLIENT_EXTRACT_RAW_TEXT) || 1500,
      aiMaxCatalogSuggestContext: Number(process.env.AI_MAX_CATALOG_SUGGEST_CONTEXT) || 500,
      aiMaxCatalogSuggestName: Number(process.env.AI_MAX_CATALOG_SUGGEST_NAME) || 150,
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://orceifacil.com.br',
      appUrl: process.env.NUXT_PUBLIC_APP_URL || 'https://app.orceifacil.com.br',
      publicProposalUrl: process.env.PUBLIC_PROPOSAL_URL || 'https://orcamento.orceifacil.com.br',
      stripeStarterPriceId: process.env.STRIPE_STARTER_PRICE_ID,
      stripePremiumPriceId: process.env.STRIPE_PREMIUM_PRICE_ID,
      stripePriceMonthly: process.env.STRIPE_PRICE_MONTHLY,
      stripePriceAnnual: process.env.STRIPE_PRICE_ANNUAL,
      stripePriceSingle: process.env.STRIPE_PRICE_SINGLE,
      stripeCredits5PriceId: process.env.STRIPE_CREDITS_5_PRICE_ID,
      stripeCredits10PriceId: process.env.STRIPE_CREDITS_10_PRICE_ID,
      gtmId: process.env.NUXT_PUBLIC_GTM_ID || '',
      gaId: process.env.NUXT_PUBLIC_GA_ID || '',
      appEnv: process.env.APP_ENVIRONMENT || 'development',
      sentry: {
        dsn: process.env.NUXT_PUBLIC_SENTRY_DSN || ''
      },
      appName: process.env.APP_NAME || 'Orcei Fácil',
      appDocumentLogo: process.env.APP_DOCUMENT_LOGO,
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000',
      pusherKey: process.env.PUSHER_KEY,
      pusherCluster: process.env.PUSHER_CLUSTER,
      integrationGoogleDriveCalendarStatus: 'true',
      emailContactDefault: process.env.EMAIL_CONTACT_DEFAULT || 'contato@orceifacil.com.br',
    }
  },

  components: [
    {
      path: '~/components',
      extensions: ['.vue'],
      pathPrefix: false,
    },
  ],

  hooks: {
    'components:extend'(components) {
      const toRemove = ['CldImage', 'CldVideoPlayer', 'CldOgImage', 'CldUploadWidget', 'CldUploadButton']
      toRemove.forEach(name => {
        const index = components.findIndex(c => c.pascalName === name || c.kebabName === name)
        if (index !== -1) components.splice(index, 1)
      })
    }
  },

  sitemap: {
    // Rotas protegidas/privadas — fora do sitemap
    exclude: [
      '/dashboard/**',
      '/admin/**',
      '/clientes/**',
      '/catalogo/**',
      '/orcamentos/**',
      '/agenda/**',
      '/relatorios/**',
      '/configuracoes/**',
      '/api/**',
      '/auth/**',
      '/p/**',       // propostas exigem token — não indexáveis
      '/maintenance',
    ],
    // URLs estáticas públicas com prioridades explícitas
    urls: [
      { loc: '/', priority: 1.0, changefreq: 'weekly', lastmod: '2026-07-09' },
      { loc: '/planos', priority: 0.8, changefreq: 'monthly', lastmod: '2026-07-09' },
      { loc: '/privacy', priority: 0.3, changefreq: 'yearly' },
      { loc: '/terms', priority: 0.3, changefreq: 'yearly' },
    ],
    i18n: false,
    autoLastmod: true,
  },

  nitro: {
    preset: 'vercel',
    exports: {
      hidePoweredBy: true
    },
    routeRules: {
      // ISR na landing: serve HTML estático do cache edge e regenera em background
      // a cada 5 min. Conteúdo (landingPage) vem de /api/system/status com fetch do lado do servidor,
      // então o skeleton não fica obsoleto; headers de segurança do '/**' continuam aplicados (merge).
      '/': {
        isr: 300
      },
      '/**': {
        headers: {
          'X-Frame-Options': 'SAMEORIGIN',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
          'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
          'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://cdn.jsdelivr.net https://*.googletagmanager.com https://*.google-analytics.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://res.cloudinary.com https://*.cloudinary.com https://*.gstatic.com https://*.googleusercontent.com https://*.google.com https://*.gravatar.com; connect-src 'self' https://viacep.com.br https://*.stripe.com https://*.sentry.io wss://*.pusher.com https://*.pusher.com https://res.cloudinary.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; frame-src 'self' https://js.stripe.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self';"
        }
      },
      '/api/_auth/**': {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, private, proxy-revalidate',
          'Vary': 'Cookie, Authorization'
        }
      },
      '/api/auth/**': {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, private, proxy-revalidate',
          'Vary': 'Cookie, Authorization'
        }
      }
    }
  },

  compatibilityDate: '2024-04-03',
  devtools: { enabled: process.env.NODE_ENV !== 'production' },

  sentry: {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    // Upload de sourcemaps somente em build de produção. O token também é
    // removido do processo (abaixo), pois o plugin Sentry lê a env var direto.
    authToken: process.env.APP_ENVIRONMENT === 'production' ? process.env.SENTRY_AUTH_TOKEN : undefined,
    sourcemaps: {
      filesToDeleteAfterUpload: ['.output/**/public/**/*.map']
    }
  }
})