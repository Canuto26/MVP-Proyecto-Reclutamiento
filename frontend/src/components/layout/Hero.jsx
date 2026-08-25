import { Link } from 'react-router-dom'

export function Hero({ children }) {
  return (
    <div className="hero page">
      <header className="hero__nav animate-in">
        <Link className="hero__brand" to="/">
          Apto<span>.</span>
        </Link>
      </header>
      <div className="hero__stage">
        <div className="hero__visual" aria-hidden="true" />
        <div className="hero__content animate-in-delay">{children}</div>
      </div>
    </div>
  )
}
