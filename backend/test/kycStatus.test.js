import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kycStatusFromLatest, PROFILE_KYC_NONE } from '../src/kyc/kycStatus.js'

test('sin filas KYC el perfil es no_solicitado', () => {
  assert.equal(kycStatusFromLatest(null), PROFILE_KYC_NONE)
  assert.equal(kycStatusFromLatest({}), PROFILE_KYC_NONE)
})

test('el estado del perfil es el status de la última solicitud', () => {
  assert.equal(kycStatusFromLatest({ status: 'pendiente' }), 'pendiente')
  assert.equal(kycStatusFromLatest({ status: 'en_revision_interna' }), 'en_revision_interna')
  assert.equal(kycStatusFromLatest({ status: 'verificado' }), 'verificado')
  assert.equal(kycStatusFromLatest({ status: 'rechazado' }), 'rechazado')
})
