import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'

const LINKS = [
  { id: 'que-es', label: '¿Qué es Apto?' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'institucion', label: 'Institución' },
  { id: 'contacto', label: 'Legalidad' },
]

export function Hero({ children, onOpenSection }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  function choose(id) {
    setOpen(false)
    onOpenSection(id)
  }

  return (
    <div className="hero page">
      <div className="hero__visual" aria-hidden="true" />
      <header className={`hero__nav${open ? ' hero__nav--open' : ''}`}>
        <Link className="hero__brand" to="/">
          Apto.
        </Link>
        <button
          type="button"
          className="hero__menu"
          aria-expanded={open}
          aria-controls="hero-menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          <span className="sr-only">{open ? 'Cerrar menú' : 'Abrir menú'}</span>
        </button>
        <nav id="hero-menu" className="hero__links" aria-label="Secciones del inicio">
          {LINKS.map((item) => (
            <button key={item.id} type="button" onClick={() => choose(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      <div className="hero__stage">
        <div className="hero__content animate-in">{children}</div>
      </div>
    </div>
  )
}
