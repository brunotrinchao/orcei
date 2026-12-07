/**
 * GET /api/support/chat — conversa aberta do usuário (para o widget carregar
 * o histórico ao abrir). Sem polling: o widget chama 1x ao abrir.
 */
import { ProfileService } from '../../services/ProfileService'
import { SupportTicket } from '../../models/SupportTicket'
import { checkRateLimit } from '../../utils/rate-limit'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user) {
    throw createError({ statusCode: 401, statusMessage: 'Não autorizado' })
  }

  await checkRateLimit(event, { max: 30, windowMs: 60 * 1000, keyPrefix: 'support-chat-read' })

  const profile = await ProfileService.getByUserId((session.user as any).id)
  if (!profile) {
    throw createError({ statusCode: 404, statusMessage: 'Perfil não encontrado' })
  }

  const ticket = await SupportTicket.findOne({
    profileId: profile._id,
    status: { $in: ['aberto', 'em_andamento'] },
  })
    .sort({ updatedAt: -1 })
    .lean()

  if (!ticket) return { ticket: null }

  return {
    ticket: {
      id: ticket._id.toString(),
      status: ticket.status,
      summary: ticket.summary,
      messages: (ticket.messages || []).map((m: any) => ({
        sender: m.sender,
        text: m.text,
        createdAt: m.createdAt,
      })),
    },
  }
})
