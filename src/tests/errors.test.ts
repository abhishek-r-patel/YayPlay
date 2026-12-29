import { describe, expect, it } from 'vitest'
import { classifyServiceError } from '../platform/lib/errors'

describe('classifyServiceError', () => {
  it('classifies paused database errors', () => {
    const result = classifyServiceError(new Error('Project is paused due to inactivity'))
    expect(result.kind).toBe('paused')
    expect(result.message).toMatch(/paused/i)
  })

  it('classifies free-tier capacity errors', () => {
    const result = classifyServiceError(new Error('Too many connections on free plan'))
    expect(result.kind).toBe('capacity')
    expect(result.message).toMatch(/capacity/i)
  })

  it('classifies rate limit errors', () => {
    const result = classifyServiceError(new Error('429 over_request_rate_limit'))
    expect(result.kind).toBe('rate_limit')
    expect(result.message).toMatch(/too many requests/i)
  })

  it('classifies network errors', () => {
    const result = classifyServiceError(new Error('Failed to fetch'))
    expect(result.kind).toBe('network')
    expect(result.message).toMatch(/connection lost/i)
  })

  it('preserves generic error messages', () => {
    const result = classifyServiceError(new Error('Room code not found.'))
    expect(result.kind).toBe('generic')
    expect(result.message).toBe('Room code not found.')
  })

  it('uses fallback for unknown error values', () => {
    const result = classifyServiceError(null, 'Custom fallback')
    expect(result.kind).toBe('generic')
    expect(result.message).toBe('Custom fallback')
  })
})
