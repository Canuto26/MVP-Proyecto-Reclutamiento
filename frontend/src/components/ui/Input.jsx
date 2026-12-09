import { Eye, EyeOff } from 'lucide-react'
import { forwardRef, useState } from 'react'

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

export const PasswordInput = forwardRef(function PasswordInput({ className = '', ...props }, ref) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="input-secret">
      <input
        ref={ref}
        {...props}
        className={['input', className].filter(Boolean).join(' ')}
        type={visible ? 'text' : 'password'}
      />
      <button
        type="button"
        className="input-secret__toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>
    </div>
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
