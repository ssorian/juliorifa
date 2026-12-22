type Entry = {
  code: 'UNEXPECTED_ERROR'
  scope: string
  name: string
  cause?: string
  at: string[]
}

// Error messages can carry SQL parameters (contact or bank data), so only the class,
// a machine code and stack locations are logged.
export function describeUnexpected(scope: string, error: unknown): Entry {
  const seen = error instanceof Error ? error : undefined
  const source = (seen?.cause ?? error) as { code?: unknown } | null | undefined
  const cause = source?.code
  return {
    code: 'UNEXPECTED_ERROR',
    scope,
    name: seen?.constructor.name ?? typeof error,
    ...(typeof cause === 'string' && /^[A-Z0-9_]{1,40}$/.test(cause)
      ? { cause }
      : {}),
    // The stack starts with the message: drop it before looking for locations.
    at: (seen?.stack ?? '')
      .replace(seen?.message ?? '', '')
      .split('\n')
      .filter((line) => /^\s+at .*:\d+:\d+\)?$/.test(line))
      .slice(0, 5)
      .map((line) => line.trim()),
  }
}
export function reportUnexpected(scope: string, error: unknown) {
  console.error(JSON.stringify(describeUnexpected(scope, error)))
}
