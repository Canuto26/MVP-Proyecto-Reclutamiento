import { Link } from 'react-router-dom'

export function Shell({ nav, wide = false, children }) {
  return (
    <div className="shell">
      <header className="shell__top">
        <Link className="shell__brand" to="/">
          Apto<span>.</span>
        </Link>
        <nav className="shell__nav">{nav}</nav>
      </header>
      <main
        className={
          wide
            ? 'shell__main animate-in'
            : 'shell__main shell__main--narrow animate-in'
        }
      >
        {children}
      </main>
    </div>
  )
}
