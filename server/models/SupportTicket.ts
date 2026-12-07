import { Schema, model } from 'mongoose'

export type SupportTicketStatus = 'aberto' | 'em_andamento' | 'resolvido'
export type SupportTicketCategory =
  | 'orcamento'
  | 'pagamento_creditos'
  | 'login_acesso'
  | 'assinatura'
  | 'conta'
  | 'outro'
export type SupportTicketPriority = 'baixa' | 'media' | 'alta'
export type SupportMessageSender = 'user' | 'agent' | 'admin'

const supportMessageSchema = new Schema(
  {
    sender: { type: String, enum: ['user', 'agent', 'admin'], required: true },
    text: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

const supportTicketSchema = new Schema(
  {
    profileId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    // Snapshot do usuário no momento da abertura (o ticket continua legível
    // mesmo que o perfil mude depois).
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    userPlan: { type: String, default: null },
    status: {
      type: String,
      enum: ['aberto', 'em_andamento', 'resolvido'],
      default: 'aberto',
    },
    category: {
      type: String,
      enum: ['orcamento', 'pagamento_creditos', 'login_acesso', 'assinatura', 'conta', 'outro'],
      default: 'outro',
    },
    priority: {
      type: String,
      enum: ['baixa', 'media', 'alta'],
      default: 'media',
    },
    // Resumo em 1 frase, gerado pelo agente de triagem.
    summary: { type: String, default: '' },
    source: { type: String, enum: ['chat'], default: 'chat' },
    resolvedBy: { type: String, enum: ['agente', 'admin', null], default: null },
    // Evita e-mail de escalação duplicado para o mesmo ticket.
    escalationEmailSentAt: { type: Date, default: null },
    messages: { type: [supportMessageSchema], default: [] },
  },
  { timestamps: true }
)

supportTicketSchema.index({ profileId: 1, status: 1, updatedAt: -1 })
supportTicketSchema.index({ status: 1, updatedAt: -1 })

export const SupportTicket = model('SupportTicket', supportTicketSchema)
