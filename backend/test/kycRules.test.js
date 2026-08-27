import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluateKycRules, REJECTION } from '../src/kyc/rules.js'

const ready = {
  readyForKyc: true,
  flags: { hasEvidence: true },
}

test('vía mixta con stubs OK → verificado', () => {
  const result = evaluateKycRules({
    ...ready,
    source: 'mixta',
    payload: {
      linkedin: { status: 'ok', slug: 'ana' },
      github: { status: 'ok', login: 'ana' },
    },
  })
  assert.equal(result.status, 'verificado')
  assert.equal(result.reason, null)
})

test('vía interna con evidencias → verificado (no exige APIs)', () => {
  const result = evaluateKycRules({
    ...ready,
    source: 'interna',
    payload: { linkedin: { status: 'skipped' }, github: { status: 'skipped' } },
  })
  assert.equal(result.status, 'verificado')
})

test('sin perfil mínimo o sin evidencia → rechazado', () => {
  const incomplete = evaluateKycRules({
    readyForKyc: false,
    flags: { hasEvidence: true },
    source: 'interna',
    payload: {},
  })
  assert.equal(incomplete.status, 'rechazado')
  assert.equal(incomplete.reason, REJECTION.INCOMPLETE)

  const noEvidence = evaluateKycRules({
    readyForKyc: true,
    flags: { hasEvidence: false },
    source: 'interna',
    payload: {},
  })
  assert.equal(noEvidence.status, 'rechazado')
  assert.equal(noEvidence.reason, REJECTION.EVIDENCE)
})

test('vía linkedin OK → verificado', () => {
  const result = evaluateKycRules({
    ...ready,
    source: 'linkedin',
    payload: {
      linkedin: { status: 'ok', slug: 'ana' },
      github: { status: 'not_requested' },
    },
  })
  assert.equal(result.status, 'verificado')
})

test('vía externa sin ninguna consulta ok → rechazado por enlaces', () => {
  const result = evaluateKycRules({
    ...ready,
    source: 'mixta',
    payload: {
      linkedin: { status: 'unavailable' },
      github: { status: 'unavailable' },
    },
  })
  assert.equal(result.status, 'rechazado')
  assert.equal(result.reason, REJECTION.LINKS)
})

test('fuente OK pero sin identidad parseable → rechazado por enlaces', () => {
  const result = evaluateKycRules({
    ...ready,
    source: 'github',
    payload: { github: { status: 'ok', login: null }, linkedin: { status: 'not_requested' } },
  })
  assert.equal(result.status, 'rechazado')
  assert.equal(result.reason, REJECTION.LINKS)
})
