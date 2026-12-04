import { timingSafeEqual } from 'node:crypto'

/**
 * Comparação de token em tempo constante, sem estourar 500 quando os
 * tamanhos diferem (`timingSafeEqual` lança `RangeError` nesse caso).
 *
 * Retorna `false` quando qualquer um dos lados está ausente ou quando os
 * tamanhos são diferentes — o chamador deve responder 403, nunca 500.
 */
export function isValidProposalToken(storedToken: unknown, providedToken: unknown): boolean {
  if (typeof storedToken !== 'string' || typeof providedToken !== 'string') return false
  if (!storedToken || !providedToken) return false
  const stored = Buffer.from(storedToken)
  const provided = Buffer.from(providedToken)
  if (stored.length !== provided.length) return false
  return timingSafeEqual(stored, provided)
}
