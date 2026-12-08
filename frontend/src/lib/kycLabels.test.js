import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatKycDate,
  formatKycWhen,
  isOpenKyc,
  isResolvedKyc,
  kycBadgeLabel,
  kycBadgeVariant,
  kycCtaLabel,
  kycEntryPath,
  kycSourceLabel,
  pathAfterKycRequest,
  recruiterKycHint,
  recruiterVerifiedLine,
} from './kycLabels.js'

test('badges y CTA siguen los cinco estados CA-K7', () => {
  assert.equal(kycBadgeLabel('no_solicitado'), 'No verificado')
  assert.equal(kycBadgeVariant('no_solicitado'), 'warning')
  assert.equal(kycCtaLabel('no_solicitado'), 'Solicitar verificación')
  assert.equal(kycEntryPath('no_solicitado'), '/kyc')

  assert.equal(kycBadgeLabel('pendiente'), 'Pendiente')
  assert.equal(kycBadgeVariant('pendiente'), 'neutral')
  assert.equal(kycEntryPath('pendiente'), '/kyc/estado')
  assert.equal(kycCtaLabel('pendiente'), 'Ver estado')

  assert.equal(kycBadgeLabel('en_revision_interna'), 'En revisión')
  assert.equal(kycEntryPath('en_revision_interna'), '/kyc/estado')

  assert.equal(kycBadgeLabel('requiere_correccion'), 'Requiere corrección')
  assert.equal(kycBadgeVariant('requiere_correccion'), 'warning')
  assert.equal(kycEntryPath('requiere_correccion'), '/kyc/estado')
  assert.equal(isOpenKyc('requiere_correccion'), true)

  assert.equal(kycBadgeLabel('verificado'), 'Verificado')
  assert.equal(kycBadgeVariant('verificado'), 'success')
  assert.equal(kycEntryPath('verificado'), '/kyc/resultado')

  assert.equal(kycBadgeLabel('rechazado'), 'No aprobado')
  assert.equal(kycBadgeVariant('rechazado'), 'warning')
  assert.equal(kycEntryPath('rechazado'), '/kyc/resultado')
})

test('fuentes y navegación tras solicitar', () => {
  assert.equal(kycSourceLabel('mixta'), 'LinkedIn y GitHub')
  assert.equal(kycSourceLabel('interna'), 'verificación interna')
  assert.equal(pathAfterKycRequest('verificado'), '/kyc/resultado')
  assert.equal(pathAfterKycRequest('rechazado'), '/kyc/resultado')
  assert.equal(pathAfterKycRequest('pendiente'), '/kyc/estado')
  assert.equal(isOpenKyc('pendiente'), true)
  assert.equal(isResolvedKyc('verificado'), true)
})

test('hints del dashboard reclutador (D1/D2)', () => {
  assert.equal(recruiterKycHint('verificado', 'github'), 'Fuente KYC: GitHub')
  assert.equal(recruiterKycHint('verificado', 'interna'), 'Fuente KYC: revisión interna')
  assert.equal(recruiterKycHint('pendiente', null), 'Solicitud en proceso')
  assert.equal(recruiterKycHint('en_revision_interna', 'interna'), 'Fuente KYC: revisión interna')
  assert.equal(recruiterKycHint('rechazado', 'github'), 'No aprobado')
  assert.equal(recruiterKycHint('no_solicitado', null), 'Sin solicitud de verificación')
  assert.ok(recruiterVerifiedLine('verificado', 'github', '2026-08-15T12:00:00.000Z').startsWith('Verificado con GitHub'))
  assert.equal(recruiterVerifiedLine('pendiente', 'github', null), '')
})

test('formatKycDate vacía o inválida no rompe la ficha', () => {
  assert.equal(formatKycDate(null), '')
  assert.equal(formatKycDate('no-es-fecha'), '')
  assert.ok(formatKycDate('2026-08-15T12:00:00.000Z').includes('2026'))
})

test('formatKycWhen marca el mismo día como Hoy', () => {
  const now = new Date()
  const label = formatKycWhen(now.toISOString())
  assert.ok(label.startsWith('Hoy · '))
  assert.equal(formatKycWhen(null), '')
  assert.equal(formatKycWhen('no-es-fecha'), '')
})

test('CTA y rutas cubren verificado vs sin solicitud', () => {
  assert.equal(kycCtaLabel(undefined), 'Solicitar verificación')
  assert.equal(kycSourceLabel('linkedin'), 'LinkedIn')
  assert.equal(kycSourceLabel('github'), 'GitHub')
  assert.equal(kycEntryPath(undefined), '/kyc')
  assert.equal(isOpenKyc('verificado'), false)
  assert.equal(isResolvedKyc('rechazado'), true)
})
