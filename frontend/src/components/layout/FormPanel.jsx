import { Link } from 'react-router-dom'

export function FormPanel({ wide = false, children }) {
  return (
    <div className={wide ? 'form-panel form-panel--wide' : 'form-panel'}>
      {children}
    </div>
  )
}

export function FormBrand() {
  return (
    <Link className="form-panel__brand" to="/">
      Apto<span>.</span>
    </Link>
  )
}
