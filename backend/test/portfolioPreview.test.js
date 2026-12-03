import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  frameableFromHeaders,
  isBlockedTarget,
  loadPortfolioFrameable,
  loadPortfolioPreview,
  previewImageFromHtml,
} from '../src/profile/portfolioPreview.js'

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }]

test('la miniatura sale de og:image y, si falta, de twitter:image', () => {
  const page = 'https://ejemplo.test/trabajo'
  const fromOg = previewImageFromHtml(
    `<meta name="twitter:image" content="https://cdn.ejemplo.test/tw.png">
     <meta content="https://cdn.ejemplo.test/og.png" property="og:image">`,
    page,
  )
  assert.equal(fromOg, 'https://cdn.ejemplo.test/og.png')

  const fromTwitter = previewImageFromHtml(
    `<meta name="twitter:image" content="/portada.jpg">`,
    page,
  )
  assert.equal(fromTwitter, 'https://ejemplo.test/portada.jpg')
  assert.equal(previewImageFromHtml('<p>sin meta</p>', page), null)
})

test('una imagen local o con esquema distinto no se usa', () => {
  assert.equal(isBlockedTarget('http://127.0.0.1/a'), true)
  assert.equal(isBlockedTarget('http://localhost/a'), true)
  assert.equal(isBlockedTarget('http://10.0.0.8/a'), true)
  assert.equal(isBlockedTarget('https://user:pass@ejemplo.test/a'), true)
  assert.equal(
    previewImageFromHtml('<meta property="og:image" content="http://127.0.0.1/a.png">', 'https://ejemplo.test/'),
    null,
  )
  assert.equal(
    previewImageFromHtml('<meta property="og:image" content="javascript:alert(1)">', 'https://ejemplo.test/'),
    null,
  )
})

test('no sigue una redirección hacia la red local y devuelve la imagen pública', async () => {
  const calls = []
  const redirecting = async (url) => {
    calls.push(String(url))
    return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1/secreto' } })
  }
  assert.equal(
    await loadPortfolioPreview('https://ejemplo.test/portafolio', {
      fetchImpl: redirecting,
      lookupImpl: publicLookup,
    }),
    null,
  )
  assert.deepEqual(calls, ['https://ejemplo.test/portafolio'])

  const html = '<meta property="og:image" content="https://cdn.ejemplo.test/portada.png">'
  const image = await loadPortfolioPreview('https://ejemplo.test/portafolio', {
    fetchImpl: async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }),
    lookupImpl: publicLookup,
  })
  assert.equal(image, 'https://cdn.ejemplo.test/portada.png')
})

test('el recuadro solo se permite si la página no prohíbe embeberse', async () => {
  assert.equal(frameableFromHeaders(new Headers()), true)
  assert.equal(frameableFromHeaders(new Headers({ 'x-frame-options': 'DENY' })), false)
  assert.equal(frameableFromHeaders(new Headers({ 'x-frame-options': 'SAMEORIGIN' })), false)
  assert.equal(
    frameableFromHeaders(new Headers({ 'content-security-policy': "default-src 'self'; frame-ancestors 'none'" })),
    false,
  )
  assert.equal(
    frameableFromHeaders(new Headers({ 'content-security-policy': 'frame-ancestors *' })),
    true,
  )

  const calls = []
  const blocked = await loadPortfolioFrameable('https://ejemplo.test/portafolio', {
    fetchImpl: async (url) => {
      calls.push(String(url))
      return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1/secreto' } })
    },
    lookupImpl: publicLookup,
  })
  assert.equal(blocked, false)
  assert.deepEqual(calls, ['https://ejemplo.test/portafolio'])

  const allowed = await loadPortfolioFrameable('https://ejemplo.test/portafolio', {
    fetchImpl: async () => new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } }),
    lookupImpl: publicLookup,
  })
  assert.equal(allowed, true)
})

test('si la página no responde, no hay miniatura', async () => {
  const image = await loadPortfolioPreview('https://ejemplo.test/portafolio', {
    fetchImpl: async () => {
      throw new Error('timeout')
    },
    lookupImpl: publicLookup,
  })
  assert.equal(image, null)
})
