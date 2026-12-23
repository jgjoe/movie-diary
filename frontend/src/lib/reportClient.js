import { validateReportPayload } from './reportSchema.js'
import { reportApiUrl } from './features.js'

export async function submitRecommendationReport(payload, {
  apiUrl = reportApiUrl(), fetchImpl = fetch, timeoutMs = 10000, signal,
} = {}) {
  const failed = { ok: false, code: 'failed' }
  const validated = validateReportPayload(payload)
  if (!apiUrl || !validated.ok || signal?.aborted) return failed
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, timeoutMs)
  try {
    const response = await fetchImpl(apiUrl, {
      method: 'POST', credentials: 'omit', redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validated.value), signal: controller.signal,
    })
    if (response.status === 429) return { ok: false, code: 'rate_limit' }
    if (response.status === 503) return { ok: false, code: 'unavailable' }
    if (!response.ok) return failed
    const { ok, id } = await response.json()
    return ok === true && typeof id === 'string' && id ? { ok, id } : failed
  } catch {
    return failed
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
