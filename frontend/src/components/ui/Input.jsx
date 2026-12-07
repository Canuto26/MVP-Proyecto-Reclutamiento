import { forwardRef } from 'react'

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} className={['input', className].filter(Boolean).join(' ')} {...props} />
})

export const Select = forwardRef(function Select({ className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={['input', 'select', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </select>
  )
})

export function Textarea({ className = '', ...props }) {
  return (
    <textarea
      className={['input', 'input--textarea', className].filter(Boolean).join(' ')}
      {...props}
    />
  )
}
