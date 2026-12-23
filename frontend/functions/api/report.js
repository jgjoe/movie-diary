import { REPORT_TTL_SECONDS, validateReportPayload } from '../../src/lib/reportSchema.js'
import { json, preflight, requestGuard } from './tmdb-movie.js'

const guard = requestGuard('POST', 3, 'report')
const limit = 4096
const unavailable = () => json({ error: 'report_unavailable' }, 503)
const invalid = (status = 400) => json({ error: 'invalid_input' }, status)

async function report(request, env) {
  if (typeof env?.REPORTS?.put !== 'function') return unavailable()
  if (Number(request.headers.get('content-length')) > limit) return invalid(413)
  let payload
  try {
    const reader = request.body.getReader()
    const bytes = new Uint8Array(limit)
    let size = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (size + value.byteLength > limit) {
        reader.cancel().catch(() => {})
        return invalid(413)
      }
      bytes.set(value, size)
      size += value.byteLength
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size))
    payload = validateReportPayload(JSON.parse(text))
  } catch {
    return invalid()
  }
  if (!payload.ok) return invalid()

  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const record = { id, createdAt, ...payload.value }
  try {
    await env.REPORTS.put(`report:${createdAt}:${id}`, JSON.stringify(record), {
      expirationTtl: REPORT_TTL_SECONDS,
    })
  } catch {
    return unavailable()
  }
  return json({ ok: true, id }, 201)
}

export function onRequestPost({ request, env }) {
  return guard(request, Infinity, () => report(request, env))
}

export const onRequestOptions = ({ request }) => preflight(request, 'POST', 'Content-Type')
export const onRequest = context => context.request.method === 'OPTIONS'
  ? onRequestOptions(context) : onRequestPost(context)
