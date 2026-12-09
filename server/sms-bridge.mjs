/**
 * ARKTECH Twilio SMS bridge (demo) - zero-dependency Node HTTP server.
 *
 * The browser cannot hold Twilio credentials, so this tiny local service
 * relays SMS dispatch requests to the Twilio REST API:
 *
 *   POST /api/irrigation-advisory/sms-dispatch
 *     body: { fieldIds, messages, senderId, recipients: { <fieldId>: {farmer, phone} } }
 *     -> SmsDispatchResult[] (same shape the dashboard consumes)
 *
 *   GET  /health  -> { ok, twilio: "configured" | "not-configured" }
 *
 * Credentials are read from the project-root .env (never exposed to Vite):
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
 *   TWILIO_FROM_NUMBER (E.164, e.g. +1415xxxxxxx) or TWILIO_MESSAGING_SERVICE_SID
 *   TWILIO_DEMO_TO    (optional) - override recipient so every demo message
 *                     lands on YOUR verified number (handy for Twilio trials)
 *
 * Run:  npm run sms-bridge   (then set VITE_SMS_MODE=twilio in .env)
 */
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.dirname(fileURLToPath(new URL('..', import.meta.url)))

// --- minimal .env loader (no dotenv dependency) ---
const env = {}
try {
  for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !line.trim().startsWith('#')) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
} catch {
  /* no .env - credentials must come from the process environment */
}
const val = (k) => env[k] ?? process.env[k] ?? ''
const PORT = Number(val('SMS_BRIDGE_PORT') || 8787)
const ACCOUNT_SID = val('TWILIO_ACCOUNT_SID')
const AUTH_TOKEN = val('TWILIO_AUTH_TOKEN')
const FROM_NUMBER = val('TWILIO_FROM_NUMBER')
const MESSAGING_SERVICE_SID = val('TWILIO_MESSAGING_SERVICE_SID')
const DEMO_TO = val('TWILIO_DEMO_TO')
const configured = Boolean(ACCOUNT_SID && AUTH_TOKEN && (FROM_NUMBER || MESSAGING_SERVICE_SID))

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function json(res, code, body) {
  const data = JSON.stringify(body)
  res.writeHead(code, { ...CORS, 'Content-Type': 'application/json; charset=utf-8' })
  res.end(data)
}

/** Normalise Indian mobile numbers to E.164 (+91XXXXXXXXXX) for Twilio */
function toE164(raw) {
  const digits = String(raw).replace(/\D/g, '')
  if (raw.trim().startsWith('+') && digits.length > 10) return `+${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
  if (digits.length === 10) return `+91${digits}`
  return null
}

/** POST form-encoded body to the Twilio REST API */
function twilioSend(to, body) {
  const params = new URLSearchParams({ To: to, Body: body })
  if (MESSAGING_SERVICE_SID) params.set('MessagingServiceSid', MESSAGING_SERVICE_SID)
  else params.set('From', FROM_NUMBER)
  const auth = Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString('base64')
  return fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  })
}

const mapStatus = (s) =>
  s === 'delivered' ? 'Delivered' : s === 'sent' ? 'Sent' : ['queued', 'accepted', 'scheduled'].includes(s) ? 'Queued' : 'Failed'

async function dispatch(req, res, payload) {
  const { fieldIds = [], messages = {}, recipients = {} } = payload ?? {}
  if (!configured) {
    return json(res, 503, {
      error:
        'Twilio not configured. Set TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER in .env, then restart.',
    })
  }
  const send = async (fieldId, i) => {
    const phone = recipients[fieldId]?.phone ?? ''
    const body = messages[fieldId] ?? ''
    const to = DEMO_TO ? toE164(DEMO_TO) : toE164(phone)
    if (!to || !body) {
      return { fieldId, phone, status: 'Failed', messageId: '', segments: 1, provider: 'Twilio' }
    }
    try {
      const r = await twilioSend(to, body)
      const data = await r.json()
      if (r.ok) {
        return {
          fieldId,
          phone,
          status: mapStatus(data.status),
          messageId: data.sid ?? '',
          segments: Number(data.num_segments) || 1,
          provider: 'Twilio',
        }
      }
      console.error(`[twilio] ${fieldId} -> ${data.code} ${data.message}`)
      return { fieldId, phone, status: 'Failed', messageId: `ERR-${data.code ?? r.status}`, segments: 1, provider: 'Twilio' }
    } catch (err) {
      console.error(`[twilio] ${fieldId} network error:`, err)
      return { fieldId, phone, status: 'Failed', messageId: 'ERR-NETWORK', segments: 1, provider: 'Twilio' }
    }
  }
  // small concurrency so 26 blocks clear well inside the browser timeout
  const results = []
  const CHUNK = 8
  for (let i = 0; i < fieldIds.length; i += CHUNK) {
    results.push(...(await Promise.all(fieldIds.slice(i, i + CHUNK).map((id, j) => send(id, i + j)))))
  }
  json(res, 200, results)
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS)
    return res.end()
  }
  if (req.method === 'GET' && req.url === '/health') {
    return json(res, 200, {
      ok: true,
      twilio: configured ? 'configured' : 'not-configured',
      demoTo: DEMO_TO ? DEMO_TO.replace(/\d(?=\d{4})/g, '*') : null,
    })
  }
  if (req.method === 'POST' && req.url === '/api/irrigation-advisory/sms-dispatch') {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      try {
        dispatch(req, res, JSON.parse(raw || '{}'))
      } catch {
        json(res, 400, { error: 'Invalid JSON body' })
      }
    })
    return
  }
  json(res, 404, { error: 'Not found' })
})

server.listen(PORT, () => {
  console.log(`[ARKTECH SMS bridge] listening on http://localhost:${PORT}`)
  console.log(`  Twilio credentials: ${configured ? 'configured' : 'NOT configured (set them in .env)'}`)
  if (DEMO_TO) console.log(`  Demo override: all messages go to ${DEMO_TO.replace(/\d(?=\d{4})/g, '*')}`)
})
