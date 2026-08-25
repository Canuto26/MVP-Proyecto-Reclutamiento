import { FormPanel, FormBrand } from '../../components/layout/FormPanel.jsx'

export function AuthScreenStub({ tag, title, children }) {
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <p className="screen-tag">{tag}</p>
          <FormBrand />
          <h1 className="form-panel__title">{title}</h1>
          <p className="form-panel__lead muted">Estructura lista. Contenido del flujo en 3.1.2.</p>
          {children}
        </FormPanel>
      </div>
    </main>
  )
}
