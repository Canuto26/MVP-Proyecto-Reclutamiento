export function Field({ label, htmlFor, hint, error, action, children }) {
  return (
    <div className="field">
      {label ? (
        <div className="field__head">
          <label className="field__label" htmlFor={htmlFor}>
            {label}
          </label>
          {action}
        </div>
      ) : null}
      {children}
      {hint ? <p className="field__hint">{hint}</p> : null}
      {error ? <p className="field__error">{error}</p> : null}
    </div>
  )
}
