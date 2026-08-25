import { Link } from 'react-router-dom'
import { FormBrand, FormPanel } from '../components/layout/FormPanel.jsx'
import { Button } from '../components/ui/Button.jsx'

export function ModulePlaceholder({ tag, title, wbs, backTo, backLabel }) {
  return (
    <main className="page page--center">
      <div className="animate-in">
        <FormPanel>
          <p className="screen-tag">{tag}</p>
          <FormBrand />
          <h1 className="form-panel__title">{title}</h1>
          <p className="form-panel__lead muted">Este módulo se implementa en {wbs}.</p>
          <Button variant="primary" block to={backTo}>
            {backLabel}
          </Button>
          <div className="form-panel__footer">
            <p className="hint">
              <Link to="/">Volver al inicio</Link>
            </p>
          </div>
        </FormPanel>
      </div>
    </main>
  )
}
