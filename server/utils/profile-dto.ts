/**
 * DTO seguro do Profile para respostas de API.
 *
 * Os tokens do Google (`accessToken`/`refreshToken`) existem no documento
 * do Mongo e são necessários server-side (GoogleService, automações), mas
 * NUNCA devem chegar ao navegador: qualquer XSS/roubo de sessão exporia
 * Drive/Calendar do usuário. Em vez dos tokens, o front recebe apenas
 * `googleIntegration.connected` (booleano) + `grantedScopes`, que é o
 * suficiente para a UI de integrações decidir o que exibir.
 */
export function sanitizeProfile(profile: any): any {
  const obj = typeof profile?.toObject === 'function' ? profile.toObject() : { ...(profile || {}) }
  const integration = obj.googleIntegration
  if (integration && typeof integration === 'object') {
    const { accessToken: _accessToken, refreshToken: _refreshToken, ...safeIntegration } = integration
    obj.googleIntegration = {
      ...safeIntegration,
      connected: Boolean(_refreshToken)
    }
  }
  return obj
}
