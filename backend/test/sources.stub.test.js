import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consultStub, parseGithubLogin, parseLinkedinSlug } from '../src/kyc/sources.stub.js'
import { consultExternalSources } from '../src/kyc/sources.js'

test('parsea login de GitHub y slug de LinkedIn', () => {
  assert.equal(parseGithubLogin('https://github.com/ana-kyc'), 'ana-kyc')
  assert.equal(parseLinkedinSlug('https://www.linkedin.com/in/ana-kyc'), 'ana-kyc')
})

test('stub OK por defecto y fail/timeout por marcador en la URL', () => {
  const ok = consultStub('github', 'https://github.com/ana-kyc')
  assert.equal(ok.status, 'ok')
  assert.equal(ok.mode, 'stub')
  assert.equal(ok.login, 'ana-kyc')

  const fail = consultStub('linkedin', 'https://linkedin.com/in/stub-fail-user')
  assert.equal(fail.status, 'unavailable')
  assert.equal(fail.code, 'EXTERNAL_KYC_UNAVAILABLE')

  const timeout = consultStub('github', 'https://github.com/stub-timeout')
  assert.equal(timeout.reason, 'timeout')
})

test('si todas las fuentes pedidas fallan, sugiere fallback interno', async () => {
  const result = await consultExternalSources({
    wantLinkedin: true,
    wantGithub: true,
    linkedinUrl: 'https://linkedin.com/in/stub-fail',
    githubUrl: 'https://github.com/stub-unavailable',
  })
  assert.equal(result.allFailed, true)
  assert.equal(result.fallbackSuggested, true)
})
