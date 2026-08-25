export function Input({ className = '', ...props }) {
  return <input className={['input', className].filter(Boolean).join(' ')} {...props} />
}

export function Select({ className = '', children, ...props }) {
  return (
    <select className={['input', 'select', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </select>
  )
}
