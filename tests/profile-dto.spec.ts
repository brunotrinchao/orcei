import { describe, it, expect } from 'vitest'
import { sanitizeProfile } from '../server/utils/profile-dto'

describe('sanitizeProfile', () => {
  it('never exposes Google accessToken/refreshToken', () => {
    const profile = {
      _id: 'prof-1',
      name: 'Bruno',
      email: 'bruno@test.com',
      googleIntegration: {
        email: 'bruno@gmail.com',
        accessToken: 'ya29.secret',
        refreshToken: '1//secret',
        grantedScopes: ['https://www.googleapis.com/auth/drive.file']
      }
    }

    const dto = sanitizeProfile(profile)

    expect(dto.googleIntegration.accessToken).toBeUndefined()
    expect(dto.googleIntegration.refreshToken).toBeUndefined()
    expect(dto.googleIntegration.connected).toBe(true)
    expect(dto.googleIntegration.email).toBe('bruno@gmail.com')
    expect(dto.googleIntegration.grantedScopes).toEqual(['https://www.googleapis.com/auth/drive.file'])
    // O documento original não é mutado
    expect(profile.googleIntegration.refreshToken).toBe('1//secret')
  })

  it('reports connected=false when there is no refreshToken', () => {
    const dto = sanitizeProfile({ googleIntegration: { email: 'a@b.com', grantedScopes: [] } })
    expect(dto.googleIntegration.connected).toBe(false)
    expect(dto.googleIntegration.refreshToken).toBeUndefined()
  })

  it('handles profiles without googleIntegration', () => {
    const dto = sanitizeProfile({ name: 'Bruno' })
    expect(dto.name).toBe('Bruno')
    expect(dto.googleIntegration).toBeUndefined()
  })
})
