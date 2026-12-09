import { useEffect, useState } from 'react'
import { Building2, ChevronRight, GraduationCap, Handshake, Users } from 'lucide-react'
import { Link, NavLink, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { Card } from '../../components/ui/card.jsx'
import { fetchCharacterization } from '../../lib/characterization.js'
import { logoutAccount } from '../../lib/auth.js'
import { cn } from '../../lib/cn.js'
import { ACADEMIC_LABELS } from '../../lib/profileLabels.js'
import { ChartCard, ColumnChart } from './analytics/Charts.jsx'
import { registrationColumns, totalOf } from './analytics/format.js'
import {
  AcademicSplit,
  AspirantAnalytics,
  GraduateCuts,
  GroupTrends,
  RecruiterAnalytics,
  RecruiterSplit,
} from './analytics/panels.jsx'
import '../../styles/analytics.css'

const TABS = [
  { to: '/inicio/administrador', label: 'General', end: true },
  { to: '/inicio/administrador/estudiante', label: 'Estudiantes', end: false },
  { to: '/inicio/administrador/egresado', label: 'Egresados', end: false },
  { to: '/inicio/administrador/reclutadores', label: 'Reclutadores', end: false },
]

function useCharacterization(academicStatus, enabled = true) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!enabled) return undefined
    let cancelled = false
    setError('')
    fetchCharacterization(academicStatus || undefined)
      .then((payload) => {
        if (!cancelled) setDetail(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la caracterización.')
      })
    return () => {
      cancelled = true
    }
  }, [academicStatus, enabled])

  return { detail, error }
}

function AnalyticsTabs() {
  return (
    <nav aria-label="Vistas de analítica" className="mb-6 flex gap-1 border-b border-[#E2E8F0]">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cn('analytics-tab', isActive && 'is-active')
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}

function Crumb({ current }) {
  return (
    <nav aria-label="Miga de pan" className="mb-2 flex items-center gap-1 text-sm">
      <Link to="/inicio/administrador" className="text-[#64748B] no-underline hover:text-[#00592D]">
        General
      </Link>
      <ChevronRight className="size-3.5 text-[#94A3B8]" aria-hidden="true" />
      <span className="font-medium text-[#1E293B]">{current}</span>
    </nav>
  )
}

function KpiCard({ label, value, icon: Icon, tone = 'green' }) {
  return (
    <Card className="ui-card--pad">
      <div className="kpi-card">
        <span className={tone === 'gold' ? 'kpi-card__icon kpi-card__icon--gold' : 'kpi-card__icon'}>
          <Icon aria-hidden="true" />
        </span>
        <div>
          <p className="kpi-card__label">{label}</p>
          <p className="kpi-card__value">{value}</p>
        </div>
      </div>
    </Card>
  )
}

function StatusLine({ error, ready, loading }) {
  if (error) return <p className="m-0 text-sm text-[#DC2626]">{error}</p>
  if (!ready) return <p className="m-0 text-sm text-[#64748B]">{loading}</p>
  return null
}

function AdminNav({ back = false }) {
  const navigate = useNavigate()

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  return (
    <>
      {back ? (
        <Button variant="ghost" to="/inicio/administrador">
          Volver a la caracterización
        </Button>
      ) : null}
      <Badge>Administrador</Badge>
      <Button variant="ghost" onClick={handleLogout}>
        Cerrar sesión
      </Button>
    </>
  )
}

function academicItems(aspirants) {
  return aspirants.academicStatus.map((item) => ({
    key: item.key,
    label: ACADEMIC_LABELS[item.key] || item.key,
    count: item.count,
  }))
}

export function CharacterizationGroupPage() {
  const { academicStatus } = useParams()
  const valid = academicStatus === 'estudiante' || academicStatus === 'egresado'
  const { detail, error } = useCharacterization(valid ? academicStatus : null, valid)
  const [cut, setCut] = useState('mes')
  const ready = detail?.academicStatus === academicStatus
  const title = ACADEMIC_LABELS[academicStatus]

  if (!valid) return <Navigate to="/inicio/administrador" replace />

  const aspirants = ready ? detail.aspirants : null
  const graduates = ready && academicStatus === 'egresado' ? detail.graduates : null
  const slice = graduates
    ? cut === 'mes'
      ? graduates.characterization.month
      : graduates.characterization.history
    : null
  const history = graduates?.registrations.history || []
  const accumulated = totalOf(history)

  return (
    <Shell wide nav={<AdminNav back />}>
      <div className="analytics-root">
        <AnalyticsTabs />
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Crumb current={title} />
            <h1>{academicStatus === 'egresado' ? 'Analítica de Egresados' : 'Analítica de Estudiantes'}</h1>
          </div>
          {academicStatus === 'egresado' ? (
            <div className="flex flex-col items-start gap-1">
              <div className="cut-toggle" role="group" aria-label="Corte de egresados">
                <button type="button" className={cut === 'mes' ? 'is-active' : undefined} onClick={() => setCut('mes')}>
                  Mes en curso
                </button>
                <button type="button" className={cut === 'historico' ? 'is-active' : undefined} onClick={() => setCut('historico')}>
                  Histórico
                </button>
              </div>
              <p className="m-0 text-xs text-[#64748B]">Hora de Bogotá</p>
            </div>
          ) : null}
        </header>

        <StatusLine error={error} ready={ready} loading="Cargando la caracterización." />

        {aspirants && academicStatus === 'estudiante' ? (
          <>
            <div className="analytics-grid analytics-grid--kpi">
              <KpiCard label="Total estudiantes" value={aspirants.total} icon={Users} />
              <KpiCard label="Intereses en estudiantes" value={detail.interests.total} icon={Handshake} tone="gold" />
            </div>
            <AspirantAnalytics aspirants={aspirants} />
          </>
        ) : null}

        {aspirants && graduates ? (
          <>
            <div className="analytics-grid analytics-grid--kpi">
              <KpiCard
                label={cut === 'mes' ? 'Registros del mes' : 'Registros históricos'}
                value={cut === 'mes' ? graduates.registrations.month : accumulated}
                icon={GraduationCap}
              />
              <KpiCard label="Intereses en egresados" value={detail.interests.total} icon={Handshake} tone="gold" />
            </div>
            {cut === 'mes' && graduates.registrations.month === 0 ? (
              <p className="m-0 text-sm text-[#64748B]">Sin registros en el mes en curso.</p>
            ) : null}
            {cut === 'historico' ? (
              <ChartCard
                title="Registros por mes"
                empty={history.length === 0}
                emptyLabel="Sin registros históricos."
              >
                <p className="m-0 mb-4 text-sm text-[#64748B]">
                  Cuentas de egresados según el mes en que se crearon en la plataforma.
                </p>
                <ColumnChart items={registrationColumns(history)} />
              </ChartCard>
            ) : null}
            <GraduateCuts slice={slice} />
            <h2 className="pt-2">Perfil del egresado</h2>
            <AspirantAnalytics aspirants={aspirants} />
          </>
        ) : null}
        {ready ? <GroupTrends trends={detail.trends} /> : null}
      </div>
    </Shell>
  )
}

export function CharacterizationRecruitersPage() {
  const { detail, error } = useCharacterization(null)
  const recruiters = detail?.recruiters

  return (
    <Shell wide nav={<AdminNav back />}>
      <div className="analytics-root">
        <AnalyticsTabs />
        <header>
          <Crumb current="Reclutadores" />
          <h1>Analítica de Reclutadores</h1>
        </header>
        <StatusLine error={error} ready={Boolean(recruiters)} loading="Cargando la caracterización." />
        {recruiters ? (
          <>
            <div className="analytics-grid analytics-grid--kpi">
              <KpiCard label="Total reclutadores" value={recruiters.total} icon={Building2} />
              <KpiCard label="Intereses registrados" value={detail.interests.total} icon={Handshake} tone="gold" />
            </div>
            <RecruiterAnalytics recruiters={recruiters} />
          </>
        ) : null}
      </div>
    </Shell>
  )
}

export function CharacterizationPage() {
  const { detail, error } = useCharacterization(null)
  const aspirants = detail?.aspirants
  const recruiters = detail?.recruiters

  return (
    <Shell wide nav={<AdminNav />}>
      <div className="analytics-root">
        <AnalyticsTabs />
        <header>
          <h1>Analítica General — Ingeniería de Sistemas (Ubaté)</h1>
        </header>
        <StatusLine error={error} ready={Boolean(aspirants && recruiters)} loading="Cargando la caracterización." />
        {aspirants && recruiters ? (
          <>
            <div className="analytics-grid analytics-grid--3">
              <KpiCard label="Total aspirantes" value={aspirants.total} icon={Users} />
              <KpiCard label="Total reclutadores" value={recruiters.total} icon={Building2} />
              <KpiCard label="Intereses registrados" value={detail.interests.total} icon={Handshake} tone="gold" />
            </div>
            <AcademicSplit items={academicItems(aspirants)} />
            <AspirantAnalytics aspirants={aspirants} />
            <RecruiterSplit total={recruiters.total} />
            <RecruiterAnalytics recruiters={recruiters} />
          </>
        ) : null}
      </div>
    </Shell>
  )
}
