import { describe, it, expect } from 'vitest'
import { createHmac, randomBytes } from 'node:crypto'
import {
  verifyAssinafyWebhookSignature,
  decodeAssinafyWebhookSecret,
  ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS
} from '../server/utils/assinafy-webhook'

// Segredo de teste no formato real da Assinafy: `whsec_` + base64.
const TEST_KEY = randomBytes(32)
const TEST_SECRET = `whsec_${TEST_KEY.toString('base64')}`
const NOW = Math.floor(Date.now() / 1000)
const RAW_BODY = '{"event":"signer_signed_document","document_id":"doc_123"}'

function sign(webhookId: string, timestamp: number, body: string, key: Buffer = TEST_KEY): string {
  return createHmac('sha256', key).update(`${webhookId}.${timestamp}.${body}`).digest('base64')
}

function validInput(overrides: Record<string, unknown> = {}) {
  const timestamp = NOW
  return {
    signature: `v1,${sign('msg_test123', timestamp, RAW_BODY)}`,
    webhookId: 'msg_test123',
    webhookTimestamp: String(timestamp),
    rawBody: RAW_BODY,
    secret: TEST_SECRET,
    nowSeconds: NOW,
    ...overrides
  }
}

describe('verifyAssinafyWebhookSignature (Standard Webhooks)', () => {
  it('accepts a valid v1 signature', () => {
    expect(verifyAssinafyWebhookSignature(validInput())).toBe(true)
  })

  it('accepts when ANY v1 entry matches (key rotation)', () => {
    const timestamp = NOW
    const input = validInput({
      signature: `v1,${sign('msg_test123', timestamp, RAW_BODY, randomBytes(32))} v1,${sign('msg_test123', timestamp, RAW_BODY)}`
    })
    expect(verifyAssinafyWebhookSignature(input)).toBe(true)
  })

  it('rejects a wrong signature', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ signature: 'v1,aW52YWxpZA==' }))).toBe(false)
  })

  it('rejects a tampered body', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ rawBody: '{"event":"other"}' }))).toBe(false)
  })

  it('rejects a timestamp older than the 5-minute tolerance', () => {
    const old = NOW - ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS - 1
    expect(verifyAssinafyWebhookSignature(validInput({
      webhookTimestamp: String(old),
      signature: `v1,${sign('msg_test123', old, RAW_BODY)}`
    }))).toBe(false)
  })

  it('rejects a timestamp more than 5 minutes in the future', () => {
    const future = NOW + ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS + 1
    expect(verifyAssinafyWebhookSignature(validInput({
      webhookTimestamp: String(future),
      signature: `v1,${sign('msg_test123', future, RAW_BODY)}`
    }))).toBe(false)
  })

  it('accepts a timestamp just inside the tolerance', () => {
    const ts = NOW - ASSINAFY_WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS + 10
    expect(verifyAssinafyWebhookSignature(validInput({
      webhookTimestamp: String(ts),
      signature: `v1,${sign('msg_test123', ts, RAW_BODY)}`
    }))).toBe(true)
  })

  it('rejects a missing signature header', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ signature: undefined }))).toBe(false)
  })

  it('rejects a missing webhook-id', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ webhookId: undefined }))).toBe(false)
  })

  it('rejects a missing or non-numeric timestamp', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ webhookTimestamp: undefined }))).toBe(false)
    expect(verifyAssinafyWebhookSignature(validInput({ webhookTimestamp: 'not-a-number' }))).toBe(false)
  })

  it('rejects when no secret is configured (fail closed)', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ secret: '' }))).toBe(false)
  })

  it('ignores entries of unknown versions', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ signature: 'v2,AAAA' }))).toBe(false)
  })

  it('accepts a secret without the whsec_ prefix (same base64 key)', () => {
    expect(verifyAssinafyWebhookSignature(validInput({ secret: TEST_KEY.toString('base64') }))).toBe(true)
  })
})

describe('decodeAssinafyWebhookSecret', () => {
  it('decodes whsec_ + base64 to the raw key', () => {
    expect(decodeAssinafyWebhookSecret(TEST_SECRET).equals(TEST_KEY)).toBe(true)
  })

  it('falls back to raw bytes when the value is not valid base64', () => {
    const secret = 'not-base64!!!'
    expect(decodeAssinafyWebhookSecret(secret).equals(Buffer.from(secret, 'utf8'))).toBe(true)
    // ...e a verificação com essa chave de fallback funciona.
    const key = Buffer.from(secret, 'utf8')
    const ts = NOW
    expect(verifyAssinafyWebhookSignature({
      signature: `v1,${sign('msg_x', ts, RAW_BODY, key)}`,
      webhookId: 'msg_x',
      webhookTimestamp: String(ts),
      rawBody: RAW_BODY,
      secret,
      nowSeconds: NOW
    })).toBe(true)
  })
})
