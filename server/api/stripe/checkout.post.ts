import { ProfileService } from '../../services/ProfileService'
import { sanitizeError } from '../../utils/error-handler'
import { getConfiguredPriceCredits } from '../../utils/stripe-pricing'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session?.user) throw createError({ statusCode: 401 })

  const profile = await ProfileService.getByUserId((session.user as any).id)
  if (!profile) throw createError({ statusCode: 404 })

  const body = await readBody(event)
  const { tier, type = 'subscription' } = body

  if (!tier) throw createError({ statusCode: 400, statusMessage: 'Tier is required' })
  if (type !== 'subscription' && type !== 'credits') {
    throw createError({ statusCode: 400, statusMessage: 'Tipo de checkout inválido' })
  }

  const config = useRuntimeConfig()
  const stripe = useStripe()
  let priceId: string | null = null
  let mode: 'subscription' | 'payment' = 'subscription'

  if (type === 'subscription') {
    // Whitelist server-side: só tiers lógicos conhecidos, mapeados para os
    // preços configurados em env. Um `price_` arbitrário NÃO é aceito aqui.
    const subscriptionPrices: Record<string, string | undefined> = {
      premium_monthly: config.public.stripePriceMonthly,
      premium_annual: config.public.stripePriceAnnual,
      starter: config.public.stripeStarterPriceId,
      premium: config.public.stripePremiumPriceId
    }
    priceId = subscriptionPrices[tier] || null
    mode = 'subscription'
  } else {
    // Pacotes avulsos de créditos: só tiers lógicos com preço configurado.
    // pro_pack (30 créditos) e agency_pack (100) NÃO têm preço em env —
    // antes eles caíam em stripePremiumPriceId / stripePriceAnnual (preços
    // de ASSINATURA) ou 'price_mock_*'. Sem preço one-time configurado, o
    // checkout é rejeitado: crie o preço no Stripe (ele passa a ser listado
    // em /api/stripe/plans e o front envia o `price_` direto, validado
    // abaixo) ou configure o preço correspondente em env.
    const creditPrices: Record<string, string | undefined> = {
      single_credit: config.public.stripePriceSingle,
      starter_pack: config.public.stripeCredits10PriceId,
      credits_10: config.public.stripeCredits10PriceId,
      credits_5: config.public.stripeCredits5PriceId
    }
    priceId = creditPrices[tier] || null

    // Fluxo dinâmico: o front envia o `price_` listado em /api/stripe/plans.
    // O preço é validado no Stripe antes de criar a sessão: precisa estar
    // ativo, ser one-time e ter créditos resolvíveis (metadata ou env).
    if (!priceId && typeof tier === 'string' && tier.startsWith('price_')) {
      let verified = false
      try {
        const price = await stripe.prices.retrieve(tier, { expand: ['product'] })
        const product = price?.product as any
        const credits = parseInt(product?.metadata?.credits || price?.metadata?.credits || '', 10)
        const configuredCredits = getConfiguredPriceCredits(config, tier)
        verified = !!price?.active && price?.type === 'one_time' &&
          (configuredCredits !== null || (Number.isFinite(credits) && credits > 0))
      } catch (verifyErr) {
        console.error('[Stripe Checkout] Falha ao verificar Price ID:', tier, verifyErr)
      }
      if (!verified) {
        throw createError({
          statusCode: 400,
          statusMessage: 'Preço inválido ou não configurado para compra avulsa de créditos.'
        })
      }
      priceId = tier
    }
    mode = 'payment'
  }

  if (!priceId) {
    throw createError({
      statusCode: 400,
      statusMessage: `Pacote desconhecido ou preço não configurado: ${tier}. Configure as variáveis NUXT_PUBLIC_STRIPE_... no seu arquivo .env para testar pagamentos.`
    })
  }

  try {
    const sessionParams: any = {
      customer: profile.stripeCustomerId || undefined,
      customer_email: profile.stripeCustomerId ? undefined : profile.email,
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      mode: mode,
      billing_address_collection: 'auto',
      success_url: `${process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/planos?success=true`,
      cancel_url: `${process.env.NUXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/planos?canceled=true`,
      metadata: {
        userId: (session.user as any).id,
        profileId: profile._id.toString(),
        type: type,
        tier: tier
      }
    }

    // Para pagamentos avulsos de créditos, reduzimos a validade da sessão para 1 hora
    // Isso acelera o disparo de checkout.session.expired para recuperar o carrinho rapidamente
    if (mode === 'payment') {
      sessionParams.expires_at = Math.floor(Date.now() / 1000) + 3600
    }

    const checkoutSession = await stripe.checkout.sessions.create(sessionParams)

    return { url: checkoutSession.url }
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error)
    const isMissingKey = error.message?.includes('Stripe API Key is missing') || error.message?.includes('STRIPE_SECRET_KEY')
    if (isMissingKey) {
      throw createError({
        statusCode: 422,
        statusMessage: 'A integração com o gateway de pagamentos não está ativa neste ambiente. Configure a STRIPE_SECRET_KEY no .env'
      })
    }
    throw sanitizeError(error, 'Erro ao iniciar checkout')
  }
})
