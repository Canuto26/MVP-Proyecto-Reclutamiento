import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button.jsx'
import { Field } from '../../components/ui/Field.jsx'
import { Textarea } from '../../components/ui/Input.jsx'
import { getSearch, recommendCandidates } from '../../lib/dashboard.js'
import { getRecruiterProfile } from '../../lib/profile.js'

const EMPTY_COPY = {
  no_match: 'Ningún perfil verificado coincide con lo que agregaste.',
  empty: 'No hay perfiles verificados para recomendar.',
}

export function RecommendationModal({ open, onClose }) {
  const [description, setDescription] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [needsSearch, setNeedsSearch] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([getRecruiterProfile(), getSearch()])
      .then(async ([profile, search]) => {
        if (cancelled) return
        setDescription(profile?.profile?.description || '')
        const missing = !search?.search
        setNeedsSearch(missing)
        if (missing) return
        const data = await recommendCandidates('')
        if (!cancelled) setResult(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la recomendación.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  async function handleAsk(event) {
    event.preventDefault()
    setAsking(true)
    setError('')
    try {
      const data = await recommendCandidates(query)
      setNeedsSearch(false)
      setResult(data)
    } catch (err) {
      setResult(null)
      if (err.code === 'SEARCH_REQUIRED') setNeedsSearch(true)
      else setError(err.message || 'No se pudo pedir la recomendación.')
    } finally {
      setAsking(false)
    }
  }

  return createPortal(
    <div
      className="modal-layer"
      onClick={onClose}
    >
      <div
        className="modal modal--wide animate-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recomendacion-titulo"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="screen-tag">D4 · Recomendación</p>
        <h2 id="recomendacion-titulo" className="modal__title">Pedir candidatos</h2>
        <p className="modal__lead muted">
          Los tres perfiles verificados con mayor índice para tu búsqueda. Si escribes varias
          palabras, basta con que el perfil tenga una. Quien coincida en más palabras queda primero.
        </p>

        {loading ? <p className="muted">Cargando…</p> : null}
        {error ? <p className="field__error">{error}</p> : null}

        {!loading && needsSearch ? (
          <p className="hint">
            Define la búsqueda para pedir una recomendación.{' '}
            <Link to="/busqueda">Definir búsqueda</Link>
          </p>
        ) : null}

        {!loading ? (
          <form onSubmit={handleAsk}>
            <p className="hint">
              {description
                ? `Descripción de la empresa: ${description}`
                : 'La empresa todavía no tiene una descripción corta.'}{' '}
              <Link to="/empresa">Editar datos de empresa</Link>
            </p>
            {result?.terms?.length > 0 ? (
              <p className="hint">Se buscó: {result.terms.join(', ')}.</p>
            ) : null}
            {result && result.query && result.terms?.length === 0 ? (
              <p className="hint">
                La frase no dejó términos concretos. Se muestran los tres perfiles con mayor índice.
              </p>
            ) : null}
            {result?.items?.length > 0 ? (
              <section className="candidate-list" aria-label="Recomendaciones" style={{ marginTop: 'var(--space-5)' }}>
                {result.items.map((item) => (
                  <article className="candidate" key={item.id}>
                    <h3 className="candidate__name">{item.fullName}</h3>
                    <p>
                      <strong>Índice {item.compatibility?.score ?? 0}/100</strong>
                    </p>
                    <p>{item.phrase}</p>
                    <div className="candidate__actions">
                      <Button variant="secondary" to={`/candidatos/${item.id}`}>
                        Ver ficha
                      </Button>
                    </div>
                  </article>
                ))}
              </section>
            ) : null}
            {result && result.items.length === 0 ? (
              <div className="empty-state" style={{ marginTop: 'var(--space-5)' }}>
                <p className="empty-state__text">
                  {result.terms?.length
                    ? `Ningún perfil verificado contiene ${result.terms.join(', ')}.`
                    : EMPTY_COPY[result.reason] || EMPTY_COPY.empty}
                </p>
              </div>
            ) : null}
            <div style={{ marginTop: 'var(--space-5)' }}>
              <Field
                label="¿Qué más estás buscando?"
                htmlFor="consulta"
                hint="Puedes escribir palabras sueltas o una frase. De la frase se toman los términos concretos."
              >
                <Textarea
                  id="consulta"
                  value={query}
                  maxLength={200}
                  placeholder="Por ejemplo: busco aspirantes con manejo de frontend"
                  onChange={(event) => setQuery(event.target.value)}
                />
              </Field>
            </div>
            <div className="modal__actions">
              <Button type="submit" variant="primary" disabled={asking || needsSearch}>
                {asking ? 'Buscando…' : 'Pedir candidatos'}
              </Button>
              <Button type="button" variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
