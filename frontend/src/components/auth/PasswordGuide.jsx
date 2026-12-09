import { useEffect, useRef, useState } from 'react'
import { inspectPassword, PASSWORD_HELP } from '../../lib/passwordPolicy.js'

const STRENGTH_LABEL = {
  debil: 'Débil',
  media: 'Media',
  fuerte: 'Fuerte',
}

export function PasswordTip({ role = 'neutral', children }) {
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const help = PASSWORD_HELP[role] || PASSWORD_HELP.neutral

  useEffect(() => {
    const node = rootRef.current
    if (!node) return undefined
    const show = () => setOpen(true)
    const hide = (event) => {
      if (!node.contains(event.relatedTarget)) setOpen(false)
    }
    node.addEventListener('focusin', show)
    node.addEventListener('focusout', hide)
    if (node.contains(document.activeElement)) setOpen(true)
    return () => {
      node.removeEventListener('focusin', show)
      node.removeEventListener('focusout', hide)
    }
  }, [])

  return (
    <div className="password-tip" ref={rootRef}>
      {children}
      {open ? (
        <p className="password-tip__bubble" role="tooltip">
          {help}
        </p>
      ) : null}
    </div>
  )
}

export function PasswordGuide({ password, context, details = true }) {
  const report = inspectPassword(password, context)
  const started = String(password || '').length > 0
  const strength = report.strength

  return (
    <div className="password-guide">
      <div>
        <p className="password-guide__label">
          {strength ? `Fortaleza: ${STRENGTH_LABEL[strength]}` : 'Fortaleza'}
        </p>
        <div className="password-guide__track" aria-hidden="true">
          {strength ? (
            <div className={`password-guide__fill password-guide__fill--${strength}`} />
          ) : null}
        </div>
      </div>
      {details ? (
        <ul className="password-guide__list password-guide__list--compact">
          {report.items.map((item) => {
            const state = !started ? '' : item.met ? ' password-guide__item--met' : ' password-guide__item--miss'
            return (
              <li className={`password-guide__item${state}`} key={item.id}>
                {item.met && started ? 'Cumple: ' : 'Pendiente: '}
                {item.label}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
