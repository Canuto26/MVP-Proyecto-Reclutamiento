import { Award, ShieldCheck, TrendingUp, User, X } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { Hero } from '../../components/layout/Hero.jsx'
import { Button } from '../../components/ui/Button.jsx'

const POINTS = [
  {
    icon: ShieldCheck,
    title: 'Confiable',
    text: 'Verificación segura y transparente',
  },
  {
    icon: Award,
    title: 'Académico',
    text: 'Enfocado en competencias técnicas validadas',
  },
  {
    icon: TrendingUp,
    title: 'Empleabilidad',
    text: 'Demuestra tu talento con evidencia',
  },
]

const SECTIONS = {
  'que-es': {
    title: '¿Qué es Apto?',
    lead: 'Apto verifica competencias técnicas de estudiantes y egresados de Ingeniería de Sistemas de la Universidad de Cundinamarca, sede Ubaté. El perfil reúne lo que la persona declara, la evidencia que adjunta y el resultado de la revisión.',
    points: [
      'Competencias, experiencia y certificaciones quedan en el mismo perfil.',
      'La verificación indica si un moderador ya revisó ese contenido.',
      'La empresa consulta el perfil al buscar candidatos. Los informes del piloto solo muestran conteos: no publican nombres, correos ni documentos.',
    ],
  },
  beneficios: {
    title: 'Beneficios',
    groups: [
      {
        title: 'Para quien estudia o ya se graduó',
        points: [
          'Muestras con evidencia lo que sabes hacer, no solo el título.',
          'El estado de la verificación acompaña el perfil cuando una empresa lo abre.',
        ],
      },
      {
        title: 'Para la empresa',
        points: [
          'Guardas la búsqueda con las competencias y las condiciones del cargo.',
          'La lista ordena candidatos con un índice de compatibilidad. El índice mira competencias, experiencia, certificaciones, formación y verificación.',
        ],
      },
      {
        title: 'Para el programa',
        points: [
          'Un moderador revisa cada solicitud y deja la decisión: verificado, en corrección o rechazado.',
          'La caracterización cuenta perfiles por grupo. No identifica a las personas.',
        ],
      },
    ],
  },
  'como-funciona': {
    title: 'Cómo funciona',
    ordered: true,
    points: [
      'Creas la cuenta y eliges si entras como estudiante o como egresado.',
      'Completas el perfil: titular, especialidad, disponibilidad, al menos una competencia y una experiencia o certificación. Puedes adjuntar evidencia.',
      'Pides la verificación. El perfil pasa a revisión y un moderador registra la decisión. Si corriges el perfil después, la verificación vuelve a solicitarse.',
      'El reclutador guarda lo que busca la empresa y abre la lista de candidatos. Desde ahí puede ver la ficha y registrar interés.',
    ],
  },
  institucion: {
    title: 'Institución',
    lead: 'Apto es el piloto de Ingeniería de Sistemas de la Universidad de Cundinamarca, sede Ubaté. Sirve para verificar competencias técnicas y apoyar la empleabilidad de estudiantes y egresados de ese programa.',
    points: [
      'El alcance es el programa de Ingeniería de Sistemas en la sede Ubaté.',
      'No reemplaza el registro académico de la universidad ni certifica el título.',
    ],
  },
  contacto: {
    title: 'Legalidad',
    lead: 'El tratamiento de los datos del piloto está en el aviso de privacidad: qué se recoge, para qué se usa y quién puede verlo durante el piloto.',
    link: { to: '/aviso', label: 'Leer el aviso de privacidad' },
  },
}

export function LandingPage() {
  const [sectionId, setSectionId] = useState(null)
  const closeSection = useCallback(() => setSectionId(null), [])

  return (
    <>
      <Hero onOpenSection={setSectionId}>
        <span className="hero__rule" aria-hidden="true" />
        <h1>Verificación de competencias técnicas para impulsar tu empleabilidad</h1>
        <p>
          Plataforma web con verificación y validación de competencias técnicas para la
          optimización de vinculación laboral de estudiantes y egresados de la carrera Ingeniería
          de sistemas de la Universidad de Cundinamarca, seccional Ubaté.
        </p>
        <div className="btn-group hero__actions">
          <Button variant="primary" to="/registro">
            <User aria-hidden="true" />
            Crear cuenta
          </Button>
          <Button variant="secondary" to="/login">
            <User aria-hidden="true" />
            Iniciar sesión
          </Button>
        </div>
        <ul className="hero__points">
          {POINTS.map((item) => (
            <li key={item.title}>
              <item.icon aria-hidden="true" />
              <span>
                <strong>{item.title}</strong>
                {item.text}
              </span>
            </li>
          ))}
        </ul>
      </Hero>
      <LandingInfoModal sectionId={sectionId} onClose={closeSection} />
    </>
  )
}

function SectionList({ ordered, points }) {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag className="landing-dialog__list">
      {points.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </Tag>
  )
}

function LandingInfoModal({ sectionId, onClose }) {
  const titleId = useId()
  const section = sectionId ? SECTIONS[sectionId] : null

  useEffect(() => {
    if (!section) return undefined
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [section, onClose])

  if (!section) return null

  return createPortal(
    <div className="modal-layer" onClick={onClose}>
      <div
        className="modal landing-dialog animate-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="landing-dialog__head">
          <h2 id={titleId} className="modal__title">{section.title}</h2>
          <button type="button" className="landing-dialog__close" onClick={onClose} aria-label="Cerrar">
            <X aria-hidden="true" />
          </button>
        </div>
        {section.lead ? <p className="modal__lead">{section.lead}</p> : null}
        {section.points ? (
          <SectionList ordered={section.ordered} points={section.points} />
        ) : null}
        {section.groups?.map((group) => (
          <section key={group.title} className="landing-dialog__group">
            <h3>{group.title}</h3>
            <ul>
              {group.points.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        {section.link ? (
          <p className="landing-dialog__link">
            <Link to={section.link.to} onClick={onClose}>{section.link.label}</Link>
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
