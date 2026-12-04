import { describe, it, expect } from 'vitest'
import { isValidProposalToken } from '../server/utils/token-compare'

describe('isValidProposalToken', () => {
  it('accepts identical tokens', () => {
    expect(isValidProposalToken('abc123token', 'abc123token')).toBe(true)
  })

  it('rejects a token of different length instead of throwing (RangeError)', () => {
    expect(() => isValidProposalToken('abc123token', 'short')).not.toThrow()
    expect(isValidProposalToken('abc123token', 'short')).toBe(false)
  })

  it('rejects a different token of the same length', () => {
    expect(isValidProposalToken('abc123token', 'xyz123token')).toBe(false)
  })

  it('rejects missing or non-string tokens', () => {
    expect(isValidProposalToken(undefined, 'abc')).toBe(false)
    expect(isValidProposalToken('abc', undefined)).toBe(false)
    expect(isValidProposalToken(null, null)).toBe(false)
    expect(isValidProposalToken('', 'abc')).toBe(false)
    expect(isValidProposalToken(123 as any, '123')).toBe(false)
  })
})
