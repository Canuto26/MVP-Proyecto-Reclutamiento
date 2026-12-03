import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'

const MAX_REDIRECTS = 3
const MAX_HTML_BYTES = 256 * 1024
const TIMEOUT_MS = 3000

const blocked = new BlockList()
blocked.addSubnet('0.0.0.0', 8, 'ipv4')
blocked.addSubnet('10.0.0.0', 8, 'ipv4')
blocked.addSubnet('100.64.0.0', 10, 'ipv4')
blocked.addSubnet('127.0.0.0', 8, 'ipv4')
blocked.addSubnet('169.254.0.0', 16, 'ipv4')
blocked.addSubnet('172.16.0.0', 12, 'ipv4')
blocked.addSubnet('192.168.0.0', 16, 'ipv4')
blocked.addAddress('255.255.255.255', 'ipv4')
blocked.addAddress('::', 'ipv6')
blocked.addAddress('::1', 'ipv6')
blocked.addSubnet('fc00::', 7, 'ipv6')
blocked.addSubnet('fe80::', 10, 'ipv6')

const PREVIEW_KEYS = ['og:image', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']

function isBlockedIp(address) {
  const family = isIP(address)
  if (family === 4) return blocked.check(address, 'ipv4')
  if (family === 6) {
    const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return blocked.check(mapped[1], 'ipv4')
    return blocked.check(address, 'ipv6')
  }
  return true
}

function isBlockedHostname(host) {
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host.endsWith('.local') || host.endsWith('.internal')) return true
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true
  return false
}

export function isBlockedTarget(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    return true
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true
  if (url.username || url.password) return true
  const host = url.hostname.replace(/\.+$/, '').toLowerCase()
  if (isBlockedHostname(host)) return true
  if (isIP(host) && isBlockedIp(host)) return true
  return false
}

async function hostResolvesPublic(value, lookupImpl) {
  const host = new URL(value).hostname.replace(/\.+$/, '').toLowerCase()
  if (isIP(host)) return !isBlockedIp(host)
  let records
  try {
    records = await lookupImpl(host, { all: true, verbatim: true })
  } catch {
    return false
  }
  if (!records?.length) return false
  return records.every((record) => record?.address && !isBlockedIp(record.address))
}

async function isPublicUrl(value, lookupImpl) {
  if (isBlockedTarget(value)) return false
  return hostResolvesPublic(value, lookupImpl)
}

function metaAttribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, 'i'))
  return match ? match[1] ?? match[2] ?? match[3] ?? '' : ''
}

function decodeContent(value) {
  return value.replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").trim()
}

export function previewImageFromHtml(html, pageUrl) {
  const found = {}
  for (const tag of String(html || '').match(/<meta\b[^>]*>/gi) || []) {
    const key = (metaAttribute(tag, 'property') || metaAttribute(tag, 'name')).toLowerCase()
    if (!PREVIEW_KEYS.includes(key) || found[key]) continue
    const content = decodeContent(metaAttribute(tag, 'content'))
    if (content) found[key] = content
  }
  const raw = PREVIEW_KEYS.map((key) => found[key]).find(Boolean)
  if (!raw) return null
  try {
    const absolute = new URL(raw, pageUrl)
    if (isBlockedTarget(absolute.href)) return null
    return absolute.href
  } catch {
    return null
  }
}

async function readLimited(response) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const parts = []
  let received = 0
  try {
    while (received < MAX_HTML_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      const room = MAX_HTML_BYTES - received
      const slice = value.byteLength > room ? value.subarray(0, room) : value
      parts.push(Buffer.from(slice))
      received += slice.byteLength
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(parts).toString('utf8')
}

export async function loadPortfolioPreview(pageUrl, deps = {}) {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch
  const lookupImpl = deps.lookupImpl ?? lookup
  let current = pageUrl
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!(await isPublicUrl(current, lookupImpl))) return null
      const response = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Accept: 'text/html',
          'User-Agent': 'AptoPortfolioPreview/1.0',
        },
      })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location || hop === MAX_REDIRECTS) return null
        current = new URL(location, current).href
        continue
      }
      if (response.status < 200 || response.status >= 300) return null
      const type = response.headers.get('content-type') || ''
      if (type && !/html|xml/i.test(type)) return null
      const imageUrl = previewImageFromHtml(await readLimited(response), current)
      if (!imageUrl || !(await isPublicUrl(imageUrl, lookupImpl))) return null
      return imageUrl
    }
  } catch {
    return null
  }
  return null
}

export async function portfolioPreviewFor(pageUrl) {
  if (!pageUrl || process.env.NODE_ENV === 'test') return null
  return loadPortfolioPreview(pageUrl)
}

export function frameableFromHeaders(headers) {
  const xfo = String(headers.get('x-frame-options') || '').toLowerCase()
  if (xfo.includes('deny') || xfo.includes('sameorigin')) return false
  const csp = String(headers.get('content-security-policy') || '')
  const match = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i)
  if (!match) return true
  const sources = match[1].trim().toLowerCase().split(/\s+/).filter(Boolean)
  return sources.includes('*')
}

export async function loadPortfolioFrameable(pageUrl, deps = {}) {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch
  const lookupImpl = deps.lookupImpl ?? lookup
  let current = pageUrl
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!(await isPublicUrl(current, lookupImpl))) return false
      const response = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Accept: 'text/html',
          'User-Agent': 'AptoPortfolioPreview/1.0',
        },
      })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        await response.body?.cancel?.().catch(() => {})
        if (!location || hop === MAX_REDIRECTS) return false
        current = new URL(location, current).href
        continue
      }
      await response.body?.cancel?.().catch(() => {})
      if (response.status < 200 || response.status >= 300) return false
      return frameableFromHeaders(response.headers)
    }
  } catch {
    return false
  }
  return false
}

export async function portfolioFrameableFor(pageUrl) {
  if (!pageUrl || process.env.NODE_ENV === 'test') return false
  return loadPortfolioFrameable(pageUrl)
}
