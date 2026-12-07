import { SupportTicket } from '../../../../models/SupportTicket'

const STATUSES = ['aberto', 'em_andamento', 'resolvido']

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session?.user || (session.user as any).role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso negado' })
  }

  const { page = 1, limit = 20, search = '', status = '' } = getQuery(event)
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100)
  const safePage = Math.max(Number(page) || 1, 1)

  const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const query: any = {}
  if (status && STATUSES.includes(String(status))) query.status = status
  if (search) {
    const safeSearch = escapeRegex(String(search))
    query.$or = [
      { summary: { $regex: safeSearch, $options: 'i' } },
      { userName: { $regex: safeSearch, $options: 'i' } },
      { userEmail: { $regex: safeSearch, $options: 'i' } },
    ]
  }

  const [tickets, total, counts] = await Promise.all([
    SupportTicket.find(query)
      .sort({ updatedAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    SupportTicket.countDocuments(query),
    SupportTicket.aggregate([{ $group: { _id: '$status', total: { $sum: 1 } } }]),
  ])

  const byStatus: Record<string, number> = { aberto: 0, em_andamento: 0, resolvido: 0 }
  for (const c of counts) byStatus[c._id] = c.total

  return {
    tickets: tickets.map((t: any) => ({
      id: t._id.toString(),
      userName: t.userName,
      userEmail: t.userEmail,
      userPlan: t.userPlan,
      status: t.status,
      category: t.category,
      priority: t.priority,
      summary: t.summary,
      resolvedBy: t.resolvedBy,
      messagesCount: (t.messages || []).length,
      lastMessageAt: t.messages?.length ? t.messages[t.messages.length - 1].createdAt : t.createdAt,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    })),
    total,
    page: safePage,
    limit: safeLimit,
    counts: byStatus,
  }
})
