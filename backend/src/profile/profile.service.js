import { pool } from '../db.js'
import { getProfileKycStatus, reopenKycAfterProfileChange } from '../kyc/kyc.service.js'
import { computeCompleteness } from './completeness.js'
import { portfolioFrameableFor } from './portfolioPreview.js'
import { listChildren } from './children.service.js'
import { mapCv } from './cv.service.js'
import { ProfileError, fieldError, requireJsonObject } from './errors.js'
import {
  EMPLOYMENT_STATUSES,
  GRADUATION_YEAR_MIN,
  SECTORS,
  TECHNOLOGY_MAX,
  TECHNOLOGY_NAME_MAX,
  currentGraduationYear,
} from './graduateFields.js'

export { ProfileError }

function trimOrNull(value) {
  if (value === undefined) return undefined
  if (value === null) return null
  const text = String(value).trim()
  return text === '' ? null : text
}

const PERSON_NAME = /^[\p{L}]+(?:[ -][\p{L}]+)*$/u

function personNameError(value, emptyMessage) {
  const name = String(value || '').trim()
  if (!name) return emptyMessage
  if (name.length > 150) return 'El nombre de la persona no puede superar 150 caracteres.'
  if (!PERSON_NAME.test(name)) return 'No se aceptan caracteres numéricos.'
  return null
}

function optionalHttpUrl(value, field, details) {
  const normalized = trimOrNull(value)
  if (normalized === undefined) return undefined
  if (normalized === null) return null
  if (!/^https?:\/\/.+/i.test(normalized)) {
    details.push(fieldError(field, 'Ingresa una URL que empiece por http:// o https://.'))
  }
  return normalized
}

function mapAspirant(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    academicStatus: row.academic_status,
    program: row.program,
    headline: row.headline,
    city: row.city,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    workModality: row.work_modality,
    linkedinUrl: row.linkedin_url,
    githubUrl: row.github_url,
    portfolioUrl: row.portfolio_url,
    graduationYear: row.graduation_year,
    employmentStatus: row.employment_status,
    sector: row.sector,
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    cv: mapCv(row),
    completenessPct: row.completeness_pct,
    updatedAt: row.updated_at,
  }
}

function mapRecruiter(row) {
  return {
    id: row.id,
    contactName: row.contact_name,
    companyName: row.company_name,
    contactRole: row.contact_role,
    orgType: row.org_type,
    zone: row.zone,
    websiteUrl: row.website_url,
    description: row.description,
    updatedAt: row.updated_at,
  }
}

async function getAspirantRow(userId) {
  const result = await pool.query(
    `SELECT * FROM aspirant_profiles WHERE user_id = $1`,
    [userId],
  )
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }
  return row
}

async function getRecruiterRow(userId) {
  const result = await pool.query(
    `SELECT * FROM recruiter_profiles WHERE user_id = $1`,
    [userId],
  )
  const row = result.rows[0]
  if (!row) {
    throw new ProfileError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil.')
  }
  return row
}

async function persistCompleteness(profileId, completenessPct) {
  await pool.query(
    `UPDATE aspirant_profiles
     SET completeness_pct = $2
     WHERE id = $1 AND completeness_pct IS DISTINCT FROM $2`,
    [profileId, completenessPct],
  )
}

function publicUser(user) {
  return { id: user.id, email: user.email, role: user.role }
}

export async function getAspirantProfile(user, options = {}) {
  const row = await getAspirantRow(user.id)
  const children = await listChildren(row.id)
  const completeness = computeCompleteness({
    headline: row.headline,
    primarySpecialty: row.primary_specialty,
    availabilityStatus: row.availability_status,
    competencyCount: children.competencies.length,
    experienceCount: children.experiences.length,
    certificationCount: children.certifications.length,
  })

  if (row.completeness_pct !== completeness.completenessPct) {
    await persistCompleteness(row.id, completeness.completenessPct)
    row.completeness_pct = completeness.completenessPct
  }

  const profile = mapAspirant(row)
  if (options.includePortfolioPreview && profile.portfolioUrl) {
    profile.portfolioFrameable = await portfolioFrameableFor(profile.portfolioUrl)
  }

  return {
    user: publicUser(user),
    profile,
    completenessPct: completeness.completenessPct,
    readyForKyc: completeness.readyForKyc,
    tier: completeness.tier,
    flags: completeness.flags,
    kycStatus: await getProfileKycStatus(row.id),
    competencies: children.competencies,
    experiences: children.experiences,
    certifications: children.certifications,
    counts: {
      competencies: children.competencies.length,
      experiences: children.experiences.length,
      certifications: children.certifications.length,
    },
  }
}

export async function getAspirantProfileSummary(user) {
  const payload = await getAspirantProfile(user)
  return {
    fullName: payload.profile.fullName,
    academicStatus: payload.profile.academicStatus,
    program: payload.profile.program,
    completenessPct: payload.completenessPct,
    readyForKyc: payload.readyForKyc,
    tier: payload.tier,
    flags: payload.flags,
    kycStatus: payload.kycStatus,
  }
}

export async function getRecruiterProfile(user) {
  const row = await getRecruiterRow(user.id)
  return {
    user: publicUser(user),
    profile: mapRecruiter(row),
  }
}

function parseGraduationYear(value, details) {
  if (value === null || value === '') return null
  const year = Number(value)
  const maxYear = currentGraduationYear()
  if (!Number.isInteger(year) || year < GRADUATION_YEAR_MIN || year > maxYear) {
    details.push(fieldError('graduationYear', 'El año de grado no es válido.'))
    return undefined
  }
  return year
}

function parseClosedValue(value, allowed, field, message, details) {
  const normalized = trimOrNull(value)
  if (normalized && !allowed.includes(normalized)) {
    details.push(fieldError(field, message))
  }
  return normalized
}

function parseTechnologies(value, details) {
  if (value === null) return []
  if (!Array.isArray(value)) {
    details.push(fieldError('technologies', 'Las tecnologías deben ser una lista.'))
    return undefined
  }
  if (value.length > TECHNOLOGY_MAX) {
    details.push(fieldError('technologies', `Puedes registrar hasta ${TECHNOLOGY_MAX} tecnologías.`))
    return undefined
  }
  const seen = new Set()
  const names = []
  for (const item of value) {
    if (typeof item !== 'string') {
      details.push(fieldError('technologies', 'Cada tecnología debe ser texto.'))
      return undefined
    }
    const name = item.trim()
    if (!name) {
      details.push(fieldError('technologies', 'Indica el nombre de la tecnología.'))
      return undefined
    }
    if (name.length > TECHNOLOGY_NAME_MAX) {
      details.push(
        fieldError('technologies', `Cada tecnología puede tener hasta ${TECHNOLOGY_NAME_MAX} caracteres.`),
      )
      return undefined
    }
    const key = name.toLowerCase()
    if (seen.has(key)) {
      details.push(fieldError('technologies', 'Hay tecnologías repetidas.'))
      return undefined
    }
    seen.add(key)
    names.push(name)
  }
  return names
}

export async function patchAspirantProfile(user, body) {
  requireJsonObject(body)
  const row = await getAspirantRow(user.id)
  const details = []
  const updates = []
  const values = []

  function setColumn(column, value) {
    if (value === undefined) return
    values.push(value)
    updates.push(`${column} = $${values.length}`)
  }

  if (body?.fullName !== undefined) {
    const fullName = String(body.fullName || '').trim()
    const nameError = personNameError(fullName, 'Ingresa tu nombre completo.')
    if (nameError) details.push(fieldError('fullName', nameError))
    else setColumn('full_name', fullName)
  }

  if (body?.academicStatus !== undefined) {
    if (body.academicStatus !== 'estudiante' && body.academicStatus !== 'egresado') {
      details.push(fieldError('academicStatus', 'Selecciona tu condición académica.'))
    }
    setColumn('academic_status', body.academicStatus)
  }

  if (body?.headline !== undefined) setColumn('headline', trimOrNull(body.headline))
  if (body?.city !== undefined) setColumn('city', trimOrNull(body.city))
  if (body?.primarySpecialty !== undefined) {
    setColumn('primary_specialty', trimOrNull(body.primarySpecialty))
  }

  if (body?.availabilityStatus !== undefined) {
    const value = trimOrNull(body.availabilityStatus)
    if (value && !['disponible', 'abierto', 'no_disponible'].includes(value)) {
      details.push(fieldError('availabilityStatus', 'Selecciona una disponibilidad válida.'))
    }
    setColumn('availability_status', value)
  }

  if (body?.workModality !== undefined) {
    const value = trimOrNull(body.workModality)
    if (value && !['remoto', 'hibrido', 'presencial'].includes(value)) {
      details.push(fieldError('workModality', 'Selecciona una modalidad válida.'))
    }
    setColumn('work_modality', value)
  }

  if (body?.linkedinUrl !== undefined) {
    setColumn('linkedin_url', optionalHttpUrl(body.linkedinUrl, 'linkedinUrl', details))
  }
  if (body?.githubUrl !== undefined) {
    setColumn('github_url', optionalHttpUrl(body.githubUrl, 'githubUrl', details))
  }
  if (body?.portfolioUrl !== undefined) {
    setColumn('portfolio_url', optionalHttpUrl(body.portfolioUrl, 'portfolioUrl', details))
  }

  const nextStatus = body?.academicStatus !== undefined ? body.academicStatus : row.academic_status
  if (nextStatus === 'egresado') {
    if (body?.graduationYear !== undefined) {
      setColumn('graduation_year', parseGraduationYear(body.graduationYear, details))
    }
    if (body?.employmentStatus !== undefined) {
      setColumn(
        'employment_status',
        parseClosedValue(
          body.employmentStatus,
          EMPLOYMENT_STATUSES,
          'employmentStatus',
          'Selecciona una situación laboral válida.',
          details,
        ),
      )
    }
    if (body?.sector !== undefined) {
      setColumn(
        'sector',
        parseClosedValue(body.sector, SECTORS, 'sector', 'Selecciona un sector válido.', details),
      )
    }
    if (body?.technologies !== undefined) {
      setColumn('technologies', parseTechnologies(body.technologies, details))
    }
  } else if (body?.academicStatus === 'estudiante' && row.academic_status === 'egresado') {
    setColumn('graduation_year', null)
    setColumn('employment_status', null)
    setColumn('sector', null)
    setColumn('technologies', [])
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }
  if (updates.length === 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'No hay campos para actualizar.')
  }

  values.push(row.id)
  await pool.query(
    `UPDATE aspirant_profiles
     SET ${updates.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}`,
    values,
  )

  await reopenKycAfterProfileChange(user)
  return getAspirantProfile(user, { includePortfolioPreview: true })
}

export async function patchRecruiterProfile(user, body) {
  requireJsonObject(body)
  const details = []
  const updates = []
  const values = []

  function setColumn(column, value) {
    if (value === undefined) return
    values.push(value)
    updates.push(`${column} = $${values.length}`)
  }

  if (body?.contactName !== undefined) {
    const contactName = String(body.contactName || '').trim()
    const nameError = personNameError(contactName, 'Ingresa el nombre del contacto.')
    if (nameError) details.push(fieldError('contactName', nameError))
    else setColumn('contact_name', contactName)
  }

  if (body?.companyName !== undefined) {
    const companyName = String(body.companyName || '').trim()
    if (!companyName) details.push(fieldError('companyName', 'Ingresa el nombre de la empresa.'))
    else if (companyName.length > 200) {
      details.push(fieldError('companyName', 'El nombre de la empresa no puede superar 200 caracteres.'))
    } else setColumn('company_name', companyName)
  }

  if (body?.contactRole !== undefined) {
    const contactRole = trimOrNull(body.contactRole)
    if (contactRole && contactRole.length > 120) {
      details.push(fieldError('contactRole', 'El cargo no puede superar 120 caracteres.'))
    } else setColumn('contact_role', contactRole)
  }
  if (body?.zone !== undefined) setColumn('zone', trimOrNull(body.zone))

  if (body?.orgType !== undefined) {
    const value = trimOrNull(body.orgType)
    if (value && !['empresa', 'startup', 'microempresa', 'otro'].includes(value)) {
      details.push(fieldError('orgType', 'Selecciona un tipo de organización válido.'))
    }
    setColumn('org_type', value)
  }

  if (body?.websiteUrl !== undefined) {
    setColumn('website_url', optionalHttpUrl(body.websiteUrl, 'websiteUrl', details))
  }

  if (body?.description !== undefined) {
    const description = trimOrNull(body.description)
    if (description && description.length > 280) {
      details.push(fieldError('description', 'La descripción no puede superar 280 caracteres.'))
    }
    setColumn('description', description)
  }

  if (details.length > 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', details)
  }
  if (updates.length === 0) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'No hay campos para actualizar.')
  }

  const row = await getRecruiterRow(user.id)
  values.push(row.id)
  await pool.query(
    `UPDATE recruiter_profiles
     SET ${updates.join(', ')}, updated_at = NOW()
     WHERE id = $${values.length}`,
    values,
  )

  return getRecruiterProfile(user)
}
