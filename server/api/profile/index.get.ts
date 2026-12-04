import { ProfileService } from '../../services/ProfileService'
import { sanitizeProfile } from '../../utils/profile-dto'

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  
  if (!session?.user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const userId = (session.user as any).id
  const profile = await ProfileService.getByUserId(userId)
  
  if (!profile) {
    throw createError({ statusCode: 404, statusMessage: 'Profile not found' })
  }

  // Nunca expor tokens do Google ao navegador (ver server/utils/profile-dto.ts)
  return sanitizeProfile(profile)
})
