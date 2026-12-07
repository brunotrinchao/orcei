import { Types } from 'mongoose'
import { SupportTicket } from '../../../../../models/SupportTicket'
import { sendSupportReplyEmail } from '../../../../../utils/email'

const MAX_MESSAGE = 2000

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
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text || text.length > MAX_MESSAGE) {
    throw createError({ statusCode: 400, statusMessage: 'Resposta inválida (1 a 2000 caracteres).' })
  }

  const ticket = await SupportTicket.findById(id)
  if (!ticket) {
    throw createError({ statusCode: 404, statusMessage: 'Ticket não encontrado' })
  }

  ticket.messages.push({ sender: 'admin', text })
  // Responder move o ticket para "em andamento" (salvo se o admin já o
  // tiver resolvido junto com a resposta — o PATCH de status cobre isso).
  if (ticket.status === 'aberto') ticket.status = 'em_andamento'
  await ticket.save()

  // Avisa o usuário por e-mail (reusa o Resend; sem chave, vira no-op).
  try {
    const appUrl = process.env.PUBLIC_URL || 'https://orceifacil.com.br'
    await sendSupportReplyEmail({
      userEmail: ticket.userEmail,
      userName: ticket.userName,
      summary: ticket.summary || 'seu atendimento',
      replyText: text,
      appUrl,
    })
  } catch (err) {
    console.error('[SupportAdmin] Falha ao enviar e-mail de resposta:', err)
  }

  return { ok: true, status: ticket.status }
})
