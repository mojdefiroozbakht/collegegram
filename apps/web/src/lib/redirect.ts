/**
 * Reads the post-login destination carried by the router state (`ProtectedRoute` sets it).
 * Only same-origin absolute paths are accepted, so the value cannot be used as an open redirect.
 */
export function destinationFromState(state: unknown): string | null {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null;
}
