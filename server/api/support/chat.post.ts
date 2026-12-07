/**
 * POST /api/support/chat — 1 invocação serverless por mensagem.
 *
 * Sem polling, sem websocket, sem streaming: o widget chama este endpoint
 * quando o usuário envia uma mensagem e recebe a resposta do agente na hora.
 * O ticket é a conversa: a primeira mensagem cria o ticket (status "aberto")
 * e as seguintes reutilizam o ticket aberto do usuário.
 */
import { ProfileService } from '../../services/ProfileService'
import { SupportTriageService } from '../../services/SupportTriageService'
import { SupportTicket } from '../../models/SupportTicket'
import { checkRateLimit } from '../../utils/rate-limit'
import { sendSupportTicketEmail } from '../../utils/email'

const MAX_MESSAGE = 2000

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user) {
    throw createError({ statusCode: 401, statusMessage: 'Não autorizado' })
  }

  // 10 mensagens/min por IP — evita abuso e protege a cota Vercel/LLM.
  await checkRateLimit(event, { max: 10, windowMs: 60 * 1000, keyPrefix: 'support-chat' })

  const body = await readBody(event)
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  if (!message || message.length > MAX_MESSAGE) {
    throw createError({ statusCode: 400, statusMessage: 'Mensagem inválida (1 a 2000 caracteres).' })
  }

  const profile = await ProfileService.getByUserId((session.user as any).id)
  if (!profile) {
    throw createError({ statusCode: 404, statusMessage: 'Perfil não encontrado' })
  }

  // Reutiliza o ticket aberto do usuário; senão cria um novo.
  let ticket = await SupportTicket.findOne({
    profileId: profile._id,
    status: { $in: ['aberto', 'em_andamento'] },
  }).sort({ updatedAt: -1 })

  if (!ticket) {
    ticket = await SupportTicket.create({
      profileId: profile._id,
      userName: profile.name,
      userEmail: profile.email,
      userPlan: profile.subscriptionPlan || null,
      status: 'aberto',
      messages: [],
    })
  }

  ticket.messages.push({ sender: 'user', text: message })

  // Ticket já com um admin cuidando: só anexa e avisa — sem re-triagem.
  if (ticket.status === 'em_andamento') {
    ticket.messages.push({
      sender: 'agent',
      text: 'Anotado — sua mensagem foi adicionada ao atendimento e nossa equipe já está cuidando. Te respondo por aqui mesmo.',
    })
    await ticket.save()
    return {
      ticketId: ticket._id.toString(),
      reply: ticket.messages[ticket.messages.length - 1].text,
      resolved: false,
      status: ticket.status,
    }
  }

  const triage = await SupportTriageService.triage(message, profile._id.toString())

  ticket.messages.push({ sender: 'agent', text: triage.reply })
  ticket.category = triage.category as any
  ticket.priority = triage.priority
  ticket.summary = triage.summary

  if (triage.resolved) {
    ticket.status = 'resolvido'
    ticket.resolvedBy = 'agente'
  } else {
    ticket.status = 'aberto'
    ticket.resolvedBy = null
    // Escalação: 1 e-mail por ticket (nunca em loop).
    if (!ticket.escalationEmailSentAt) {
      try {
        const appUrl = process.env.PUBLIC_URL || 'https://orceifacil.com.br'
        await sendSupportTicketEmail({
          ticketId: ticket._id.toString(),
          userName: profile.name,
          userEmail: profile.email,
          userPlan: profile.subscriptionPlan || 'gratuito',
          category: triage.category,
          priority: triage.priority,
          summary: triage.summary,
          firstMessage: message,
          adminUrl: `${appUrl}/admin/suporte`,
        })
        ticket.escalationEmailSentAt = new Date()
      } catch (err) {
        // E-mail é notificação: nunca pode quebrar o atendimento.
        console.error('[SupportChat] Falha ao enviar e-mail de escalação:', err)
      }
    }
  }

  await ticket.save()

  return {
    ticketId: ticket._id.toString(),
    reply: triage.reply,
    resolved: triage.resolved,
    status: ticket.status,
  }
})
