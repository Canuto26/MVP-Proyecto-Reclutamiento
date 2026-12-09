import { test } from 'node:test'
import assert from 'node:assert/strict'
import { composeReviewNote, reviewStatus } from './reviewNote.js'

test('la nota deja el comentario y debajo el resultado de cada apartado', () => {
  const note = composeReviewNote('Se requiere corrección en los comentarios del texto de experiencia', {
    enlaces: 'aprobado',
    experiencias: 'no_aprobado',
    certificaciones: 'aprobado',
    hoja: 'aprobado',
  })
  assert.equal(
    note,
    [
      'Se requiere corrección en los comentarios del texto de experiencia',
      'Enlaces: Aprobado.',
      'Experiencias: No aprobado.',
      'Certificaciones: Aprobado.',
      'Hoja de vida: Aprobado.',
    ].join('\n'),
  )
})

test('la competencia marcada entra en la nota y un apartado ausente no bloquea', () => {
  const note = composeReviewNote('Coherente con el perfil.', {
    enlaces: 'aprobado',
    competencias: 'no_aprobado',
  })
  assert.equal(note, ['Coherente con el perfil.', 'Enlaces: Aprobado.', 'Competencias: No aprobado.'].join('\n'))
  assert.equal(reviewStatus({ enlaces: 'aprobado', competencias: 'aprobado' }), 'verificado')
  assert.equal(reviewStatus({ enlaces: 'aprobado', competencias: '' }), null)
})

test('todos aprobados verifican; alguno no aprobado pide corrección', () => {
  const all = { enlaces: 'aprobado', experiencias: 'aprobado', certificaciones: 'aprobado', hoja: 'aprobado' }
  assert.equal(reviewStatus(all), 'verificado')
  assert.equal(reviewStatus({ ...all, experiencias: 'no_aprobado' }), 'requiere_correccion')
  assert.equal(reviewStatus({ ...all, hoja: '' }), null)
})
