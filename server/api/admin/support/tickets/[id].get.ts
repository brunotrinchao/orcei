import { Types } from 'mongoose'
import { SupportTicket } from '../../../../models/SupportTicket'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session?.user || (session.user as any).role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso negado' })
  }

  const id = getRouterParam(event, 'id')
  if (!id || !Types.ObjectId.isValid(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Ticket inválido' })
  }

  const ticket = await SupportTicket.findById(id).lean()
  if (!ticket) {
    throw createError({ statusCode: 404, statusMessage: 'Ticket não encontrado' })
  }

  return {
    ticket: {
      id: (ticket as any)._id.toString(),
      userName: (ticket as any).userName,
      userEmail: (ticket as any).userEmail,
      userPlan: (ticket as any).userPlan,
      status: (ticket as any).status,
      category: (ticket as any).category,
      priority: (ticket as any).priority,
      summary: (ticket as any).summary,
      resolvedBy: (ticket as any).resolvedBy,
      createdAt: (ticket as any).createdAt,
      updatedAt: (ticket as any).updatedAt,
      messages: ((ticket as any).messages || []).map((m: any) => ({
        sender: m.sender,
        text: m.text,
        createdAt: m.createdAt,
      })),
    },
  }
})
