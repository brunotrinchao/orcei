import { isValidProposalToken } from '../../../utils/token-compare'
import { ProposalService } from '../../../services/ProposalService'
import { Proposal } from '../../../models/Proposal'
import { checkRateLimit } from '../../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  await checkRateLimit(event, { max: 10, windowMs: 60 * 1000, keyPrefix: 'public-proposal-action' })

  const body = await readBody(event)
  const { slug, token, action, notes } = body

  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Missing Slug' })
  if (!token) throw createError({ statusCode: 400, statusMessage: 'Missing Token' })

  // Validate token before mutating — comparação em tempo constante, com
  // checagem de tamanho (token de tamanho diferente => 403, nunca 500).
  const proposal = await Proposal.findOne({ slug }).lean()
  if (!proposal) throw createError({ statusCode: 404, statusMessage: 'Proposal not found' })
  const proposalToken = (proposal as any).token
  if (!isValidProposalToken(proposalToken, token)) {
    throw createError({ statusCode: 403, statusMessage: 'Token inválido' })
  }

  if (action === 'decline') {
    return await ProposalService.declineProposal(slug)
  }

  if (action === 'request_changes') {
    return await ProposalService.requestChanges(slug, notes)
  }

  throw createError({ statusCode: 400, statusMessage: 'Invalid Action' })
})
