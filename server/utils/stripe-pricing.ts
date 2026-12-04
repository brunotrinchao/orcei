/**
 * Resolução server-side de créditos a partir de um Price ID do Stripe.
 *
 * Regra: só existem duas fontes confiáveis de "quantos créditos vale um
 * preço" — (1) os Price IDs configurados em env e (2) `product.metadata.credits`
 * no próprio Stripe. Qualquer outra inferência (ex.: adivinhar pelo nome do
 * produto, como `includes('pro')`) foi removida: ela creditava valores
 * errados para produtos renomeados e aceitava preços desconhecidos.
 */

/** Créditos de um preço configurado em env, sem chamar a API do Stripe. */
export function getConfiguredPriceCredits(config: any, priceId: string): number | null {
  const p = config?.public || {}
  if (priceId === p.stripePriceSingle) return 1
  if (priceId === p.stripeCredits5PriceId) return 5
  if (priceId === p.stripeCredits10PriceId) return 10
  return null
}

/**
 * Resolve quantos créditos um Price ID vale, consultando o Stripe quando
 * necessário. Retorna `null` quando não é possível determinar com segurança
 * (preço inexistente, inativo, sem metadados e sem mapeamento em env) —
 * o chamador NÃO deve creditar nada nesse caso.
 */
export async function resolveCreditsByPriceId(
  stripe: any,
  priceId: string,
  config: any
): Promise<number | null> {
  const configured = getConfiguredPriceCredits(config, priceId)
  if (configured !== null) return configured

  try {
    const price = await stripe.prices.retrieve(priceId, { expand: ['product'] })
    if (!price?.active) return null
    const product = price.product as any
    const credits = parseInt(product?.metadata?.credits || price?.metadata?.credits || '', 10)
    return Number.isFinite(credits) && credits > 0 ? credits : null
  } catch (err) {
    console.error('[Stripe] Erro ao resolver créditos do Price ID:', priceId, err)
    return null
  }
}
