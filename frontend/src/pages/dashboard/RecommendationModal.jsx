import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Sparkles, X } from 'lucide-react'
import { Button } from '../../components/ui/Button.jsx'
import { Input } from '../../components/ui/Input.jsx'
import { getSearch, recommendCandidates } from '../../lib/dashboard.js'
import { getRecruiterProfile } from '../../lib/profile.js'
import '../../styles/components/recommend.css'

const EMPTY_COPY = {
  no_match: 'Ningún perfil verificado coincide con esas palabras.',
  empty: 'No hay perfiles verificados para recomendar.',
}

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'AP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function reasonLine(item) {
  const score = item.compatibility?.score ?? 0
  const prefix = `${item.fullName}, ${score}/100. `
  let text = String(item.phrase || '')
  if (text.startsWith(prefix)) text = text.slice(prefix.length)
  text = text.replace(/ y está verificado\./, '.')
  text = text.replace(/\ben (\d+) de (\d+) competencias/g, '$1/$2 competencias')
  return text.replace(/\s+/g, ' ').trim()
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
        className="recommend animate-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recomendacion-titulo"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="recommend__head">
          <h2 id="recomendacion-titulo">
            <Sparkles aria-hidden="true" />
            Talento recomendado (Top 3)
          </h2>
          <button type="button" className="recommend__close" onClick={onClose} aria-label="Cerrar">
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="recommend__body">
          {loading ? <p className="muted">Cargando…</p> : null}
          {error ? <p className="field__error">{error}</p> : null}

          {!loading && needsSearch ? (
            <p className="hint">
              Define la búsqueda para ver recomendaciones.{' '}
              <Link to="/busqueda">Definir búsqueda</Link>
            </p>
          ) : null}

          {!loading ? (
            <>
              <div className="recommend-context">
                <p>
                  <span>Base de búsqueda</span>
                  {description || 'Todavía no hay una descripción corta.'}
                </p>
                <Link to="/empresa">Editar perfil →</Link>
              </div>

              <form className="recommend-ask" onSubmit={handleAsk}>
                <label htmlFor="consulta">¿Buscas algo específico?</label>
                <div className="recommend-ask__row">
                  <Input
                    id="consulta"
                    value={query}
                    maxLength={200}
                    placeholder="Ej. React, bases de datos, soporte técnico..."
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <Button type="submit" variant="primary" disabled={asking || needsSearch}>
                    {asking ? 'Buscando…' : 'Actualizar Top 3'}
                  </Button>
                </div>
              </form>

              {result?.terms?.length > 0 ? (
                <p className="hint">Prioridad: {result.terms.join(', ')}.</p>
              ) : null}
              {result && result.query && result.terms?.length === 0 ? (
                <p className="hint">No hubo palabras concretas. Se mantiene el top por índice.</p>
              ) : null}

              {result?.items?.length > 0 ? (
                <section className="recommend-list" aria-label="Recomendaciones">
                  {result.items.map((item) => (
                    <article className="recommend-card" key={item.id}>
                      <div className="recommend-card__who">
                        <div className="recommend-avatar" aria-hidden="true">
                          {initials(item.fullName)}
                        </div>
                        <div>
                          <div className="recommend-card__title">
                            <h3>{item.fullName}</h3>
                            <span className="recommend-score">{item.compatibility?.score ?? 0}/100</span>
                            <span className="recommend-verified">✓ Verificado</span>
                          </div>
                          <p>{reasonLine(item)}</p>
                        </div>
                      </div>
                      <Button variant="secondary" to={`/candidatos/${item.id}`}>
                        Ver ficha →
                      </Button>
                    </article>
                  ))}
                </section>
              ) : null}

              {result && result.items.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state__text">
                    {result.terms?.length
                      ? `Ningún perfil verificado contiene ${result.terms.join(', ')}.`
                      : EMPTY_COPY[result.reason] || EMPTY_COPY.empty}
                  </p>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <footer className="recommend__foot">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
