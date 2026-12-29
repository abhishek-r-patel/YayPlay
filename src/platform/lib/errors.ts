export type ServiceErrorKind = 'paused' | 'capacity' | 'rate_limit' | 'network' | 'auth' | 'generic'

export interface ClassifiedServiceError {
  kind: ServiceErrorKind
  message: string
}

export function classifyServiceError(error: unknown, fallback = 'Something went wrong. Please try again.'): ClassifiedServiceError {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  const lower = raw.toLowerCase()

  if (
    lower.includes('project is paused') ||
    lower.includes('project paused') ||
    lower.includes('status 544') ||
    lower.includes('544 ') ||
    lower.includes('database is paused')
  ) {
    return {
      kind: 'paused',
      message: 'YayPlay’s free database is temporarily paused due to inactivity. Please try again in a few minutes.',
    }
  }

  if (
    lower.includes('too many connections') ||
    lower.includes('connection limit') ||
    lower.includes('quota') ||
    lower.includes('message limit') ||
    lower.includes('over_limit') ||
    lower.includes('tenant_rate_limit') ||
    lower.includes('capacity')
  ) {
    return {
      kind: 'capacity',
      message: 'YayPlay is currently at its free-tier player capacity. Please wait a moment and try again.',
    }
  }

  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('429') ||
    lower.includes('over_request_rate_limit')
  ) {
    return {
      kind: 'rate_limit',
      message: 'Too many requests in a short time. Please pause a moment before trying again.',
    }
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('offline')
  ) {
    return {
      kind: 'network',
      message: 'Connection lost. Check your internet connection and try again.',
    }
  }

  if (
    lower.includes('captcha') ||
    lower.includes('turnstile') ||
    lower.includes('human verification')
  ) {
    return {
      kind: 'auth',
      message: raw || 'Complete the human verification challenge before continuing.',
    }
  }

  return {
    kind: 'generic',
    message: raw || fallback,
  }
}
