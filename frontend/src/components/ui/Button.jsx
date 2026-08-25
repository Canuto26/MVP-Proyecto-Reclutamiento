import { Link } from 'react-router-dom'

export function Button({
  variant = 'primary',
  block = false,
  to,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const classNames = [
    'btn',
    `btn--${variant}`,
    block ? 'btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (to) {
    return (
      <Link to={to} className={classNames} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button type={type} className={classNames} {...props}>
      {children}
    </button>
  )
}
