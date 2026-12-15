export async function nui<T>(route: string, payload: unknown = {}, signal?: AbortSignal): Promise<T | null> {
  if (typeof window.GetParentResourceName !== 'function') return null
  const response = await fetch(`https://${window.GetParentResourceName()}/${route}`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error('NUI request failed: ' + response.status)
  return response.json() as Promise<T>
}

// The browser can mount before Lua registers its callbacks. Only retry the
// idempotent bootstrap, never a chat submission or a moderation action.
export async function bootstrapChat(signal: AbortSignal): Promise<boolean> {
  if (typeof window.GetParentResourceName !== 'function') return false
  for (const delay of [0, 100, 250, 500, 1000, 2000, 4000]) {
    if (signal.aborted) return false
    if (delay) await new Promise(resolve => window.setTimeout(resolve, delay))
    if (signal.aborted) return false
    const attempt = new AbortController()
    const cancel = () => attempt.abort()
    signal.addEventListener('abort', cancel, { once: true })
    const timer = window.setTimeout(cancel, 2000)
    try {
      const reply = await nui<{ ok: boolean }>('chat:ready', {}, attempt.signal)
      if (reply?.ok) return true
    } catch {
      // Empty or unavailable callback during resource startup.
    } finally {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
  }
  if (!signal.aborted) console.error('[feather-chat] Bootstrap failed after seven attempts')
  return false
}

declare global {
  interface Window {
    GetParentResourceName?: () => string
  }
}
