import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export function RoleOption({ to, title, description, icon: Icon }) {
  return (
    <Link className="role-option" to={to}>
      <span className="role-option__icon" aria-hidden="true">
        <Icon />
      </span>
      <span className="role-option__copy">
        <h2 className="role-option__title">{title}</h2>
        <p className="role-option__desc">{description}</p>
      </span>
      <ChevronRight className="role-option__go" aria-hidden="true" />
    </Link>
  )
}
