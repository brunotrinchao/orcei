import { isValidProposalToken } from '../../../utils/token-compare'
import { Proposal } from '../../../models/Proposal'
import { ProposalMessage } from '../../../models/ProposalMessage'
import { checkRateLimit } from '../../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  await checkRateLimit(event, { max: 60, windowMs: 60 * 1000, keyPrefix: 'public-proposal-msgs' })

  const { slug, t: token } = getQuery(event)

  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Missing Slug' })

  const proposal = await Proposal.findOne({ slug }).lean()
  if (!proposal) throw createError({ statusCode: 404, statusMessage: 'Proposal not found' })

  // Security check: comparação em tempo constante, com checagem de tamanho
  // (token de tamanho diferente => 403, nunca 500). O token é obrigatório:
  // proposta sem token (legado) não expõe mensagens.
  if (!isValidProposalToken(proposal.token, token)) {
    throw createError({ statusCode: 403, statusMessage: 'Token inválido' })
  }

  const messages = await ProposalMessage.find({ proposalId: proposal._id }).sort({ createdAt: 1 })

  return messages
})
