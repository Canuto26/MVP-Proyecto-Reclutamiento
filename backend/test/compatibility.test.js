import assert from 'node:assert/strict'
import test from 'node:test'
import { compatibilityIndex } from '../src/dashboard/compatibility.js'

const search = {
  specialty: 'Desarrollo web',
  requiresExperience: true,
  requiresCertification: true,
  competencies: [
    { name: 'React', level: 'avanzado' },
    { name: 'Node.js', level: 'basico' },
  ],
}

test('sin búsqueda no hay índice', () => {
  assert.equal(compatibilityIndex(), null)
  assert.equal(compatibilityIndex({ search: null, profile: {} }), null)
})

test('cada parte compara la búsqueda y el nivel no cambia el puntaje', () => {
  const partial = compatibilityIndex({
    search,
    profile: {
      primarySpecialty: 'datos',
      competencyNames: ['react'],
      experienceCount: 0,
      certificationCount: 0,
      kycStatus: 'pendiente',
    },
  })
  assert.equal(partial.parts.competencies, 18)
  assert.equal(partial.parts.experience, 0)
  assert.equal(partial.parts.certifications, 0)
  assert.equal(partial.parts.formation, 0)
  assert.equal(partial.parts.verification, 0)
  assert.equal(partial.score, 18)

  const full = compatibilityIndex({
    search: {
      ...search,
      requiresExperience: false,
      requiresCertification: false,
    },
    profile: {
      primarySpecialty: 'Desarrollo Web',
      competencyNames: ['Node.js', 'React'],
      experienceCount: 0,
      certificationCount: 0,
      kycStatus: 'verificado',
    },
  })
  assert.deepEqual(full.parts, {
    competencies: 35,
    experience: 20,
    certifications: 20,
    formation: 10,
    verification: 15,
  })
  assert.equal(full.score, 100)
})

test('una de tres competencias redondea a 12', () => {
  const result = compatibilityIndex({
    search: {
      specialty: 'Redes',
      requiresExperience: true,
      requiresCertification: false,
      competencies: [{ name: 'Linux' }, { name: 'Docker' }, { name: 'Python' }],
    },
    profile: {
      primarySpecialty: 'Redes',
      competencyNames: ['docker'],
      experienceCount: 1,
      certificationCount: 0,
      kycStatus: 'rechazado',
    },
  })
  assert.equal(result.parts.competencies, 12)
  assert.equal(result.parts.experience, 20)
  assert.equal(result.parts.certifications, 20)
  assert.equal(result.parts.formation, 10)
  assert.equal(result.parts.verification, 0)
  assert.equal(result.score, 62)
})
