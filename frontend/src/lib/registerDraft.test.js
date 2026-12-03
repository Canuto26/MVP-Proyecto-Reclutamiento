import { test } from 'node:test'
import assert from 'node:assert/strict'
import { privacyReturnPath } from './registerDraft.js'

test('el aviso vuelve al registro o a la verificación de origen', () => {
  assert.equal(privacyReturnPath('/registro/reclutador'), '/registro/reclutador')
  assert.equal(privacyReturnPath('/registro/aspirante'), '/registro/aspirante')
  assert.equal(privacyReturnPath('/kyc'), '/kyc')
  assert.equal(privacyReturnPath('/login'), '/registro/aspirante')
  assert.equal(privacyReturnPath(undefined), '/registro/aspirante')
})
