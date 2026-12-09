import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bookmark, ChevronRight, SlidersHorizontal, Sparkles, Users } from 'lucide-react'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { logoutAccount } from '../../lib/auth.js'
import { getSearch, listCandidates, listInterests } from '../../lib/dashboard.js'
import { getRecruiterProfile } from '../../lib/profile.js'
import '../../styles/components/recruiter-home.css'

function greeting(profile) {
  const company = profile?.companyName?.trim()
  const contact = profile?.contactName?.trim()
  const name = company || contact
  return name ? `Hola, ${name}` : 'Panel de Reclutamiento'
}

function companyNeedsDetails(profile) {
  if (!profile) return false
  return !profile.orgType || !profile.zone?.trim() || !profile.description?.trim()
}

function searchLabel(search) {
  if (!search) return 'Sin definir'
  return '1 búsqueda definida'
}

function countLabel(count, singular, plural) {
  if (count == null) return '—'
  if (count === 0) return `Sin ${plural}`
  if (count === 1) return `1 ${singular}`
  return `${count} ${plural}`
}

function ActionCard({ to, state, icon: Icon, title, text, featured = false }) {
  return (
    <Link
      className={featured ? 'recruiter-action recruiter-action--featured' : 'recruiter-action'}
      to={to}
      state={state}
    >
      <span className="recruiter-action__icon" aria-hidden="true">
        <Icon />
      </span>
      <span className="recruiter-action__copy">
        <h2>{title}</h2>
        <p>{text}</p>
      </span>
      <span className="recruiter-action__go" aria-hidden="true">
        <ChevronRight />
      </span>
    </Link>
  )
}

export function HomeReclutadorPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [search, setSearch] = useState(null)
  const [interests, setInterests] = useState(null)
  const [talent, setTalent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      getRecruiterProfile(),
      getSearch(),
      listInterests(),
      listCandidates({ kycStatus: 'verificado', limit: 1 }),
    ]).then(([profileResult, searchResult, interestResult, talentResult]) => {
      if (cancelled) return
      if (profileResult.status === 'fulfilled') setProfile(profileResult.value.profile || null)
      if (searchResult.status === 'fulfilled') setSearch(searchResult.value.search || null)
      if (interestResult.status === 'fulfilled') setInterests(interestResult.value.items?.length ?? 0)
      if (talentResult.status === 'fulfilled') setTalent(talentResult.value.total ?? 0)
      if (profileResult.status === 'rejected') {
        setError(profileResult.reason?.message || 'No se pudo cargar el panel.')
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Reclutador</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <div className="recruiter-home">
        <header>
          <h1>{loading ? 'Panel de Reclutamiento' : greeting(profile)}</h1>
          <p className="recruiter-home__lead">
            Gestiona tus búsquedas de talento y conecta con aspirantes verificados de Ingeniería de
            Sistemas — Ubaté.
          </p>
        </header>

        {error ? <p className="field__error">{error}</p> : null}

        {!loading && companyNeedsDetails(profile) ? (
          <div className="recruiter-alert">
            <p>
              Completa el perfil de tu organización (sector, zona y descripción) para generar mayor
              confianza en los candidatos.
            </p>
            <Button variant="secondary" to="/empresa">
              Completar datos
            </Button>
          </div>
        ) : null}

        <section className="recruiter-kpis" aria-label="Resumen">
          <article className="recruiter-kpi">
            <span>Búsquedas activas</span>
            <strong>{loading ? '…' : searchLabel(search)}</strong>
          </article>
          <article className="recruiter-kpi">
            <span>Intereses registrados</span>
            <strong>{loading ? '…' : countLabel(interests, 'candidato', 'candidatos')}</strong>
          </article>
          <article className="recruiter-kpi">
            <span>Talento disponible</span>
            <strong>{loading ? '…' : countLabel(talent, 'aspirante', 'aspirantes')}</strong>
          </article>
        </section>

        <section className="recruiter-actions" aria-label="Acciones">
          <ActionCard
            to="/candidatos"
            icon={Users}
            title="Explorar candidatos"
            text="Filtra y revisa perfiles verificados por especialidad, competencias y disponibilidad."
            featured
          />
          <ActionCard
            to="/busqueda"
            icon={SlidersHorizontal}
            title="Definir búsqueda"
            text="Configura el perfil técnico, modalidad y tecnologías que necesita tu empresa."
          />
          <ActionCard
            to="/candidatos"
            state={{ recommend: true }}
            icon={Sparkles}
            title="Pedir candidatos"
            text="Solicita recomendaciones personalizadas de talento según tus requerimientos."
          />
          <ActionCard
            to="/intereses"
            icon={Bookmark}
            title="Mis intereses"
            text="Consulta los aspirantes que has marcado, sus datos de contacto y hojas de vida."
          />
        </section>
      </div>
    </Shell>
  )
}
