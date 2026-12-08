import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { kycBadgeLabel } from '../../../lib/kycLabels.js'
import { ORG_TYPE_OPTIONS, availabilityLabel, employmentLabel, modalityLabel, sectorLabel } from '../../../lib/profileLabels.js'
import { ChartCard, ColumnChart, DonutChart, HorizontalBars, ProgressList } from './Charts.jsx'
import {
  GREEN,
  availabilityFill,
  catalogFill,
  employmentFill,
  namedRanking,
  plainLabel,
  totalOf,
  verificationFill,
} from './format.js'

function optionLabel(options, value) {
  return options.find((item) => item.value === value)?.label || value
}

function counted(items, labelFor, fillFor) {
  return items.map((item) => {
    const label = labelFor(item)
    return { label, count: Number(item.count) || 0, fill: fillFor(item, label) }
  })
}

export function AcademicSplit({ items }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
      <h2 className="m-0 text-sm font-semibold text-[#00592D]">Situación académica</h2>
      <div className="mt-4 flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] sm:min-h-16 sm:flex-row">
        {items.map((item) => (
          <Link
            key={item.key}
            to={`/inicio/administrador/${item.key}`}
            style={{ flexGrow: Math.max(Number(item.count) || 0, 1), color: '#ffffff' }}
            className={
              item.key === 'egresado'
                ? 'flex min-h-14 min-w-32 items-center justify-center gap-2 bg-[#3F6212] px-4 text-sm font-semibold text-white no-underline hover:bg-[#365314] hover:text-white focus-visible:ring-2 focus-visible:ring-[#84BD00] focus-visible:ring-inset focus-visible:outline-none'
                : 'flex min-h-14 min-w-32 items-center justify-center gap-2 bg-[#00592D] px-4 text-sm font-semibold text-white no-underline hover:bg-[#00482B] hover:text-white focus-visible:ring-2 focus-visible:ring-[#84BD00] focus-visible:ring-inset focus-visible:outline-none'
            }
            aria-label={`Abrir ${item.label}, ${item.count}`}
          >
            <span>{item.label}</span>
            <span className="tabular-nums">{item.count}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <p className="m-0 mt-3 text-sm text-[#64748B]">
        Elige Estudiante o Egresado para abrir la caracterización de ese grupo.
      </p>
    </section>
  )
}

export function AspirantAnalytics({ aspirants }) {
  const availability = counted(
    aspirants.availability,
    (item) => plainLabel(item.key, availabilityLabel),
    (item) => availabilityFill(item.key),
  )
  const modality = counted(
    aspirants.modality,
    (item) => plainLabel(item.key, modalityLabel),
    (item, label) => catalogFill(label),
  )
  const completeness = aspirants.completeness.map((item) => ({
    label: `${item.pct} %`,
    short: `${item.pct}%`,
    count: Number(item.count) || 0,
    fill: GREEN,
  }))
  const verification = counted(
    aspirants.kyc,
    (item) => kycBadgeLabel(item.key),
    (item) => verificationFill(item.key),
  )
  const links = [
    { label: 'LinkedIn', count: aspirants.published.linkedin },
    { label: 'GitHub', count: aspirants.published.github },
    { label: 'Portafolio', count: aspirants.published.portfolio },
    { label: 'Hoja de vida', count: aspirants.published.cv },
  ]
  const specialties = namedRanking(aspirants.specialties, 'Sin especialidad', aspirants.specialtyMissing).map(
    (item) => ({ ...item, fill: catalogFill(item.label) }),
  )
  const competencies = (aspirants.competencies || []).map((item) => ({
    label: item.name,
    count: Number(item.count) || 0,
    fill: GREEN,
  }))

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Disponibilidad">
          <DonutChart items={availability} total={totalOf(availability)} />
        </ChartCard>
        <ChartCard title="Modalidad">
          <HorizontalBars items={modality} />
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard title="Completitud de perfil">
          <ColumnChart items={completeness} />
        </ChartCard>
        <ChartCard title="Verificación">
          <HorizontalBars items={verification} />
        </ChartCard>
        <ChartCard title="Enlaces y hoja de vida">
          <ProgressList items={links} total={aspirants.total} />
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Especialidad"
          empty={aspirants.total === 0}
          emptyLabel="Ningún perfil tiene especialidad registrada."
        >
          <HorizontalBars items={specialties} scroll />
        </ChartCard>
        <ChartCard
          title="Competencias"
          empty={competencies.length === 0}
          emptyLabel="Ningún perfil tiene competencias registradas."
        >
          <HorizontalBars items={competencies} scroll />
        </ChartCard>
      </div>
    </>
  )
}

function rankingBars(items) {
  return (items || []).map((item) => ({
    label: item.name,
    count: Number(item.count) || 0,
    fill: GREEN,
  }))
}

export function GroupTrends({ trends }) {
  if (!trends) return null
  const certifications = rankingBars(trends.certifications)
  const experiences = rankingBars(trends.experiences)
  const demanded = rankingBars(trends.demandedCompetencies)
  const average = trends.compatibilityAverage

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard
        title="Certificaciones"
        empty={certifications.length === 0}
        emptyLabel="Sin certificaciones registradas."
      >
        <HorizontalBars items={certifications} scroll />
      </ChartCard>
      <ChartCard
        title="Experiencias"
        empty={experiences.length === 0}
        emptyLabel="Sin experiencias registradas."
      >
        <HorizontalBars items={experiences} scroll />
      </ChartCard>
      <ChartCard
        title="Competencias demandadas"
        empty={demanded.length === 0}
        emptyLabel="Sin competencias en las búsquedas."
      >
        <HorizontalBars items={demanded} scroll />
      </ChartCard>
      <ChartCard
        title="Compatibilidad promedio"
        empty={average == null}
        emptyLabel="Sin búsqueda guardada."
      >
        <p className="m-0 text-3xl font-semibold tabular-nums text-[#00592D]">{average}%</p>
      </ChartCard>
    </div>
  )
}

export function RecruiterSplit({ total }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
      <h2 className="m-0 text-sm font-semibold text-[#00592D]">Reclutadores</h2>
      <Link
        to="/inicio/administrador/reclutadores"
        style={{ color: '#ffffff' }}
        className="mt-4 flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#00592D] px-4 text-sm font-semibold no-underline hover:bg-[#00482B] focus-visible:ring-2 focus-visible:ring-[#84BD00] focus-visible:ring-inset focus-visible:outline-none"
        aria-label={`Abrir Reclutadores, ${total}`}
      >
        <span>Reclutadores</span>
        <span className="tabular-nums">{total}</span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
      <p className="m-0 mt-3 text-sm text-[#64748B]">
        Abre la caracterización de las empresas: tipo de organización y zona.
      </p>
    </section>
  )
}

export function RecruiterAnalytics({ recruiters }) {
  const orgType = counted(
    recruiters.orgType,
    (item) => (item.key === 'sin_dato' ? 'Sin dato' : optionLabel(ORG_TYPE_OPTIONS, item.key)),
    (item, label) => catalogFill(label),
  )
  const zones = namedRanking(recruiters.zones, 'Sin zona', recruiters.zoneMissing).map((item) => ({
    ...item,
    fill: catalogFill(item.label),
  }))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard title="Tipo de organización">
        <ColumnChart
          items={orgType.map((item) => ({
            ...item,
            short: item.label,
          }))}
        />
      </ChartCard>
      <ChartCard
        title="Zona"
        empty={recruiters.total === 0}
        emptyLabel="Ninguna empresa tiene zona registrada."
      >
        <HorizontalBars items={zones} scroll />
      </ChartCard>
    </div>
  )
}

export function GraduateCuts({ slice }) {
  const employment = counted(
    slice.employment,
    (item) => plainLabel(item.key, employmentLabel),
    (item) => employmentFill(item.key),
  )
  const sectors = counted(
    slice.sectors,
    (item) => plainLabel(item.key, sectorLabel),
    (item, label) => catalogFill(label),
  )
  const years = [
    ...slice.graduationYears.map((item) => ({
      label: String(item.year),
      short: String(item.year),
      count: Number(item.count) || 0,
      fill: GREEN,
    })),
    ...(slice.graduationYearMissing
      ? [{ label: 'Sin año', short: 'Sin año', count: slice.graduationYearMissing, fill: '#94A3B8' }]
      : []),
  ].sort((left, right) => {
    if (left.label === 'Sin año') return 1
    if (right.label === 'Sin año') return -1
    return Number(left.label) - Number(right.label)
  })
  const technologies = (slice.technologies || []).map((item) => ({
    label: item.name,
    count: Number(item.count) || 0,
    fill: GREEN,
  }))
  const people = totalOf(employment)

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard title="Situación laboral" empty={people === 0}>
        <DonutChart items={employment} total={people} />
      </ChartCard>
      <ChartCard title="Sector" empty={people === 0}>
        <HorizontalBars items={sectors} />
      </ChartCard>
      <ChartCard title="Año de grado" empty={years.length === 0} emptyLabel="Sin año de grado registrado.">
        <ColumnChart items={years} />
      </ChartCard>
      <ChartCard
        title="Tecnologías"
        empty={technologies.length === 0}
        emptyLabel="Sin tecnologías registradas."
      >
        <HorizontalBars items={technologies} scroll />
      </ChartCard>
    </div>
  )
}
