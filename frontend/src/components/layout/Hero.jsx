import { Link } from 'react-router-dom'

const LINKS = [
  { id: 'que-es', label: '¿Qué es Apto?' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'institucion', label: 'Institución' },
  { id: 'contacto', label: 'Legalidad' },
]

export function Hero({ children, onOpenSection }) {
  return (
    <div className="hero page">
      <div className="hero__visual" aria-hidden="true" />
      <header className="hero__nav">
        <Link className="hero__brand" to="/">
          Apto.
        </Link>
        <nav className="hero__links" aria-label="Secciones del inicio">
          {LINKS.map((item) => (
            <button key={item.id} type="button" onClick={() => onOpenSection(item.id)}>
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
