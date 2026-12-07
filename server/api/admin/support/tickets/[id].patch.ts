import { Types } from 'mongoose'
import { SupportTicket } from '../../../../models/SupportTicket'

const STATUSES = ['aberto', 'em_andamento', 'resolvido']
const CATEGORIES = ['orcamento', 'pagamento_creditos', 'login_acesso', 'assinatura', 'conta', 'outro']
const PRIORITIES = ['baixa', 'media', 'alta']

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session?.user || (session.user as any).role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso negado' })
  }

  const id = getRouterParam(event, 'id')
  if (!id || !Types.ObjectId.isValid(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Ticket inválido' })
  }

  const body = await readBody(event)
  const updates: any = {}
  if (body?.status && STATUSES.includes(body.status)) updates.status = body.status
  if (body?.category && CATEGORIES.includes(body.category)) updates.category = body.category
  if (body?.priority && PRIORITIES.includes(body.priority)) updates.priority = body.priority
  if (!Object.keys(updates).length) {
    throw createError({ statusCode: 400, statusMessage: 'Nada para atualizar' })
  }

  if (updates.status === 'resolvido') updates.resolvedBy = 'admin'
  if (updates.status && updates.status !== 'resolvido') updates.resolvedBy = null

  const ticket = await SupportTicket.findByIdAndUpdate(id, updates, { new: true })
  if (!ticket) {
    throw createError({ statusCode: 404, statusMessage: 'Ticket não encontrado' })
  }

  return { ok: true, status: ticket.status }
})
