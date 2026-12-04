import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shell } from '../../components/layout/Shell.jsx'
import { Badge } from '../../components/ui/Badge.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { fetchCharacterization } from '../../lib/characterization.js'
import { logoutAccount } from '../../lib/auth.js'
import { kycBadgeLabel } from '../../lib/kycLabels.js'
import {
  ACADEMIC_LABELS,
  ORG_TYPE_OPTIONS,
  availabilityLabel,
  modalityLabel,
} from '../../lib/profileLabels.js'

function optionLabel(options, value) {
  return options.find((item) => item.value === value)?.label || value
}

function plainLabel(value, lookup) {
  if (value === 'sin_dato') return 'Sin dato'
  return lookup(value)
}

function CountGrid({ items }) {
  return (
    <div className="char-grid">
      {items.map((item) => (
        <article className="char-stat" key={item.label}>
          <p className="char-stat__value">{item.count}</p>
          <p className="char-stat__label">{item.label}</p>
        </article>
      ))}
    </div>
  )
}

function NamedList({ items, empty }) {
  if (items.length === 0) return <p className="muted">{empty}</p>
  return (
    <ul className="char-list">
      {items.map((item) => (
        <li key={item.name}>
          <span>{item.name}</span>
          <strong>{item.count}</strong>
        </li>
      ))}
    </ul>
  )
}

export function CharacterizationPage() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchCharacterization()
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'No se pudo cargar la caracterización.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogout() {
    await logoutAccount()
    navigate('/login')
  }

  const aspirants = data?.aspirants
  const recruiters = data?.recruiters

  return (
    <Shell
      wide
      nav={
        <>
          <Badge>Administrador</Badge>
          <Button variant="ghost" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </>
      }
    >
      <p className="screen-tag">Caracterización</p>
      <h1>Caracterización del programa</h1>
      <p className="muted">
        {data?.program || 'Ingeniería de Sistemas — Ubaté'}. Esta pantalla resume el programa con conteos.
      </p>

      {error ? <p className="field__error">{error}</p> : null}
      {!data && !error ? <p className="muted">Cargando la caracterización.</p> : null}

      {aspirants && recruiters ? (
        <>
          <section className="char-section">
            <h2>Aspirantes</h2>
            <CountGrid items={[{ label: 'Perfiles', count: aspirants.total }]} />
          </section>

          <section className="char-section">
            <h2>Situación académica</h2>
            <CountGrid
              items={aspirants.academicStatus.map((item) => ({
                label: ACADEMIC_LABELS[item.key] || item.key,
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Disponibilidad</h2>
            <CountGrid
              items={aspirants.availability.map((item) => ({
                label: plainLabel(item.key, availabilityLabel),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Modalidad</h2>
            <CountGrid
              items={aspirants.modality.map((item) => ({
                label: plainLabel(item.key, modalityLabel),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Especialidad</h2>
            <CountGrid items={[{ label: 'Sin especialidad', count: aspirants.specialtyMissing }]} />
            {aspirants.specialties.length > 0 ? (
              <NamedList items={aspirants.specialties} empty="" />
            ) : aspirants.specialtyMissing === 0 ? (
              <p className="muted">Ningún perfil tiene especialidad registrada.</p>
            ) : null}
          </section>

          <section className="char-section">
            <h2>Completitud</h2>
            <CountGrid
              items={aspirants.completeness.map((item) => ({
                label: `${item.pct} %`,
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Verificación</h2>
            <CountGrid
              items={aspirants.kyc.map((item) => ({
                label: kycBadgeLabel(item.key),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Enlaces y hoja de vida</h2>
            <CountGrid
              items={[
                { label: 'LinkedIn', count: aspirants.published.linkedin },
                { label: 'GitHub', count: aspirants.published.github },
                { label: 'Portafolio', count: aspirants.published.portfolio },
                { label: 'Hoja de vida', count: aspirants.published.cv },
              ]}
            />
          </section>

          <section className="char-section">
            <h2>Competencias</h2>
            <NamedList items={aspirants.competencies} empty="Ningún perfil tiene competencias registradas." />
          </section>

          <section className="char-section">
            <h2>Reclutadores</h2>
            <CountGrid items={[{ label: 'Empresas', count: recruiters.total }]} />
          </section>

          <section className="char-section">
            <h2>Tipo de organización</h2>
            <CountGrid
              items={recruiters.orgType.map((item) => ({
                label: item.key === 'sin_dato' ? 'Sin dato' : optionLabel(ORG_TYPE_OPTIONS, item.key),
                count: item.count,
              }))}
            />
          </section>

          <section className="char-section">
            <h2>Zona</h2>
            <CountGrid items={[{ label: 'Sin zona', count: recruiters.zoneMissing }]} />
            {recruiters.zones.length > 0 ? (
              <NamedList items={recruiters.zones} empty="" />
            ) : recruiters.zoneMissing === 0 ? (
              <p className="muted">Ninguna empresa tiene zona registrada.</p>
            ) : null}
          </section>

          <section className="char-section">
            <h2>Intereses</h2>
            <CountGrid items={[{ label: 'Intereses registrados', count: data.interests.total }]} />
          </section>
        </>
      ) : null}
    </Shell>
  )
}
