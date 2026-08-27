import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeCompleteness } from '../src/profile/completeness.js'

test('perfil vacío: 0%, tier vacio, no listo para KYC', () => {
  const result = computeCompleteness({})
  assert.equal(result.completenessPct, 0)
  assert.equal(result.tier, 'vacio')
  assert.equal(result.readyForKyc, false)
  assert.deepEqual(result.flags, {
    hasHeadline: false,
    hasSpecialty: false,
    hasAvailability: false,
    hasCompetency: false,
    hasEvidence: false,
  })
})

test('headline + especialidad + disponibilidad = 60% y aún vacío de evidencia', () => {
  const result = computeCompleteness({
    headline: 'Dev web',
    primarySpecialty: 'Desarrollo web',
    availabilityStatus: 'disponible',
  })
  assert.equal(result.completenessPct, 60)
  assert.equal(result.tier, 'vacio')
  assert.equal(result.readyForKyc, false)
  assert.equal(result.flags.hasCompetency, false)
})

test('básico: 80% con ≥1 competencia y sin evidencia', () => {
  const result = computeCompleteness({
    headline: 'Dev web',
    primarySpecialty: 'Datos',
    availabilityStatus: 'abierto',
    competencyCount: 1,
  })
  assert.equal(result.completenessPct, 80)
  assert.equal(result.tier, 'basico')
  assert.equal(result.readyForKyc, false)
})

test('completo mínimo con experiencia o certificación → 100% y readyForKyc', () => {
  const withExp = computeCompleteness({
    headline: 'Dev',
    primarySpecialty: 'Redes',
    availabilityStatus: 'disponible',
    competencyCount: 2,
    experienceCount: 1,
  })
  assert.equal(withExp.completenessPct, 100)
  assert.equal(withExp.tier, 'completo_minimo')
  assert.equal(withExp.readyForKyc, true)

  const withCert = computeCompleteness({
    headline: 'Dev',
    primarySpecialty: 'Redes',
    availabilityStatus: 'disponible',
    competencyCount: 1,
    certificationCount: 1,
  })
  assert.equal(withCert.readyForKyc, true)
  assert.equal(withCert.flags.hasEvidence, true)
})
