import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateFormReview } from '../src/kyc/rules.js'

const ready = {
  readyForKyc: true,
  flags: { hasEvidence: true },
  experiences: [{ startDate: '2024-01-01', endDate: '2024-06-01' }],
  certifications: [{ yearEarned: 2024, evidenceUrl: 'https://ejemplo.test/cert' }],
}

test('forma correcta deja el caso en revisión', () => {
  const result = evaluateFormReview({
    ...ready,
    linkedinUrl: 'https://www.linkedin.com/in/ana',
    githubUrl: 'https://github.com/ana',
    portfolioUrl: 'https://ana.ejemplo.test',
    cvState: 'ok',
  })
  assert.equal(result.status, 'en_revision_interna')
  assert.equal(result.reason, null)
  assert.ok(result.checks.every((item) => item.passed))
})

test('LinkedIn o GitHub fuera de su dominio piden corrección', () => {
  const linkedin = evaluateFormReview({
    ...ready,
    linkedinUrl: 'https://example.com/ana',
  })
  assert.equal(linkedin.status, 'requiere_correccion')
  assert.match(linkedin.reason, /linkedin\.com/)

  const github = evaluateFormReview({
    ...ready,
    githubUrl: 'https://gitlab.com/ana',
  })
  assert.equal(github.status, 'requiere_correccion')
  assert.match(github.reason, /github\.com/)
})

test('sin perfil mínimo o sin evidencia pide corrección', () => {
  const incomplete = evaluateFormReview({
    readyForKyc: false,
    flags: { hasEvidence: true },
  })
  assert.equal(incomplete.status, 'requiere_correccion')
  assert.match(incomplete.reason, /Perfil completo/)

  const noEvidence = evaluateFormReview({
    readyForKyc: true,
    flags: { hasEvidence: false },
  })
  assert.equal(noEvidence.status, 'requiere_correccion')
  assert.match(noEvidence.reason, /experiencia o certificación/)
})

test('fechas invertidas, año fuera de rango o PDF ilegible piden corrección', () => {
  const dates = evaluateFormReview({
    ...ready,
    experiences: [{ startDate: '2024-06-01', endDate: '2024-01-01' }],
  })
  assert.equal(dates.status, 'requiere_correccion')
  assert.match(dates.reason, /fechas/)

  const year = evaluateFormReview({
    ...ready,
    certifications: [{ yearEarned: 1970 }],
  })
  assert.equal(year.status, 'requiere_correccion')
  assert.match(year.reason, /1980/)

  const pdf = evaluateFormReview({ ...ready, cvState: 'broken' })
  assert.equal(pdf.status, 'requiere_correccion')
  assert.match(pdf.reason, /PDF/)
})

test('sin LinkedIn, GitHub ni PDF la forma puede pasar', () => {
  const result = evaluateFormReview(ready)
  assert.equal(result.status, 'en_revision_interna')
})
