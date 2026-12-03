import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  availabilityLabel,
  dateFromMonth,
  formatMonthRange,
  modalityLabel,
  monthFromDate,
  SPECIALTIES,
  SPECIALTY_GROUPS,
  specialtyOptions,
} from './profileLabels.js'

test('dateFromMonth y monthFromDate convierten AAAA-MM ↔ AAAA-MM-01', () => {
  assert.equal(dateFromMonth('2025-01'), '2025-01-01')
  assert.equal(dateFromMonth(''), null)
  assert.equal(monthFromDate('2025-01-15'), '2025-01')
  assert.equal(monthFromDate(null), '')
})

test('formatMonthRange marca vigente si no hay fin', () => {
  assert.equal(formatMonthRange('2025-01-01', null), '2025-01 — vigente')
  assert.equal(formatMonthRange('2024-02-01', '2024-12-01'), '2024-02 — 2024-12')
})

test('availabilityLabel y specialtyOptions cubren catálogo UX', () => {
  assert.equal(availabilityLabel('disponible'), 'Disponible para oportunidades')
  assert.equal(availabilityLabel('abierto'), 'Abierto a ofertas')
  assert.equal(modalityLabel('hibrido'), 'Híbrido')
  assert.equal(SPECIALTY_GROUPS.length, 15)
  assert.equal(SPECIALTIES.length, 69)
  assert.equal(new Set(SPECIALTIES).size, SPECIALTIES.length)
  const extras = specialtyOptions('IoT')
  assert.equal(extras[0], 'IoT')
  assert.ok(extras.includes('Programación de aplicaciones web'))
  assert.ok(extras.includes('Internet de las Cosas (IoT)'))
})
