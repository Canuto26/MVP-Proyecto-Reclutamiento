import assert from 'node:assert/strict'
import test from 'node:test'
import { compatibilityIndex } from '../src/dashboard/compatibility.js'

test('perfil vacío: índice 0', () => {
  const result = compatibilityIndex({})
  assert.equal(result.score, 0)
  assert.deepEqual(result.parts, {
    specialty: 0,
    competencies: 0,
    modality: 0,
    availability: 0,
    verification: 0,
    completeness: 0,
  })
})

test('cada parte suma su peso y la completitud sigue el porcentaje', () => {
  const partial = compatibilityIndex({
    primarySpecialty: 'Datos',
    competencyCount: 0,
    workModality: 'remoto',
    availabilityStatus: 'disponible',
    kycStatus: 'pendiente',
    completenessPct: 40,
  })
  assert.equal(partial.parts.specialty, 30)
  assert.equal(partial.parts.competencies, 0)
  assert.equal(partial.parts.modality, 15)
  assert.equal(partial.parts.availability, 10)
  assert.equal(partial.parts.verification, 0)
  assert.equal(partial.parts.completeness, 2)
  assert.equal(partial.score, 57)

  const full = compatibilityIndex({
    primarySpecialty: 'Desarrollo web',
    competencyCount: 2,
    workModality: 'hibrido',
    availabilityStatus: 'abierto',
    kycStatus: 'verificado',
    completenessPct: 100,
  })
  assert.equal(full.score, 100)
})
