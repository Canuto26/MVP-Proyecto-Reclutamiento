import { Link } from 'react-router-dom'

export function RoleOption({ to, title, description }) {
  return (
    <Link className="role-option" to={to}>
      <h2 className="role-option__title">{title}</h2>
      <p className="role-option__desc">{description}</p>
    </Link>
  )
}
