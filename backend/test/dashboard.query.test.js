import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  likeContains,
  parseListQuery,
  sanitizeSearchText,
} from '../src/dashboard/dashboard.query.js'
import { ProfileError } from '../src/profile/errors.js'

function assertValidation(fn) {
  try {
    fn()
    assert.fail('se esperaba ProfileError 400')
  } catch (error) {
    assert.equal(error instanceof ProfileError, true)
    assert.equal(error.status, 400)
    assert.equal(error.code, 'VALIDATION_ERROR')
    return error
  }
}

test('parseListQuery usa page 1 y limit 20 si no hay query', () => {
  const parsed = parseListQuery({})
  assert.equal(parsed.page, DEFAULT_PAGE)
  assert.equal(parsed.limit, DEFAULT_LIMIT)
  assert.equal(parsed.offset, 0)
  assert.equal(parsed.specialty, null)
  assert.equal(parsed.availability, null)
  assert.equal(parsed.kycStatus, null)
  assert.equal(parsed.modality, null)
  assert.equal(parsed.experience, null)
  assert.equal(parsed.q, null)
})

test('parseListQuery ignora page/limit/specialty/q vacíos', () => {
  const parsed = parseListQuery({
    page: '',
    limit: '',
    specialty: '   ',
    q: '',
    availability: '',
  })
  assert.equal(parsed.page, 1)
  assert.equal(parsed.limit, 20)
  assert.equal(parsed.specialty, null)
  assert.equal(parsed.q, null)
  assert.equal(parsed.availability, null)
})

test('parseListQuery calcula offset y acepta enums válidos', () => {
  const parsed = parseListQuery({
    page: '3',
    limit: '10',
    specialty: 'Desarrollo web',
    availability: 'disponible',
    kycStatus: 'pendiente',
    modality: 'hibrido',
    experience: '0-1',
    q: 'React',
  })
  assert.equal(parsed.page, 3)
  assert.equal(parsed.limit, 10)
  assert.equal(parsed.offset, 20)
  assert.equal(parsed.specialty, 'Desarrollo web')
  assert.equal(parsed.availability, 'disponible')
  assert.equal(parsed.kycStatus, 'pendiente')
  assert.equal(parsed.modality, 'hibrido')
  assert.equal(parsed.experience, '0-1')
  assert.equal(parsed.q, 'React')
})

test('page o limit inválidos → VALIDATION_ERROR', () => {
  assertValidation(() => parseListQuery({ page: '0' }))
  assertValidation(() => parseListQuery({ page: '-1' }))
  assertValidation(() => parseListQuery({ page: 'abc' }))
  assertValidation(() => parseListQuery({ limit: '0' }))
  assertValidation(() => parseListQuery({ limit: String(MAX_LIMIT + 1) }))
})

test('enums fuera de catálogo → VALIDATION_ERROR', () => {
  assertValidation(() => parseListQuery({ availability: 'ocupado' }))
  assertValidation(() => parseListQuery({ kycStatus: 'aprobado' }))
  assertValidation(() => parseListQuery({ modality: 'office' }))
  assertValidation(() => parseListQuery({ experience: 'mucho' }))
})

test('specialty o q sobre 80 caracteres → VALIDATION_ERROR', () => {
  const tooLong = 'x'.repeat(81)
  assertValidation(() => parseListQuery({ specialty: tooLong }))
  assertValidation(() => parseListQuery({ q: tooLong }))
})

test('parámetro repetido (array) → VALIDATION_ERROR', () => {
  assertValidation(() => parseListQuery({ page: ['1', '2'] }))
  assertValidation(() => parseListQuery({ limit: ['10', '20'] }))
  assertValidation(() => parseListQuery({ specialty: ['a', 'b'] }))
  assertValidation(() => parseListQuery({ q: ['ana', 'bruno'] }))
})

test('q solo con comodines SQL → VALIDATION_ERROR', () => {
  assertValidation(() => parseListQuery({ q: '%' }))
  assertValidation(() => parseListQuery({ q: '_' }))
  assertValidation(() => parseListQuery({ q: '%_%' }))
})

test('sanitizeSearchText y likeContains quitan % y _', () => {
  assert.equal(sanitizeSearchText('%Ana%'), 'Ana')
  assert.equal(likeContains('Ana'), '%Ana%')
  assert.equal(likeContains('%'), null)
  assert.equal(likeContains('  '), null)
})

test('kycStatus rechazado y no_solicitado son enums válidos', () => {
  assert.equal(parseListQuery({ kycStatus: 'rechazado' }).kycStatus, 'rechazado')
  assert.equal(parseListQuery({ kycStatus: 'no_solicitado' }).kycStatus, 'no_solicitado')
  assert.equal(parseListQuery({ experience: '3plus' }).experience, '3plus')
  assert.equal(parseListQuery({ modality: 'presencial' }).modality, 'presencial')
})
