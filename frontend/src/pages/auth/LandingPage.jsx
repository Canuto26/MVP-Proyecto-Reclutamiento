import { Hero } from '../../components/layout/Hero.jsx'
import { Button } from '../../components/ui/Button.jsx'

export function LandingPage() {
  return (
    <Hero>
      <p className="screen-tag" style={{ color: 'inherit', opacity: 0.7 }}>
        A0 · Landing
      </p>
      <h1>Competencias técnicas verificables para Ingeniería de Sistemas — Ubaté.</h1>
      <p>
        Conecta talento del programa con reclutadores. Construye tu perfil, solicita
        verificación y destaca lo que sabes hacer.
      </p>
      <div className="btn-group">
        <Button variant="primary" to="/registro">
          Crear cuenta
        </Button>
        <Button variant="secondary" to="/login">
          Iniciar sesión
        </Button>
      </div>
    </Hero>
  )
}
