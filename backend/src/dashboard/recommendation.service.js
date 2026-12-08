import { pool } from '../db.js'
import { ProfileError, fieldError, requireJsonObject } from '../profile/errors.js'
import { rememberCvText } from '../profile/cv.service.js'
import { compatibilityIndex } from './compatibility.js'
import { getSearch } from './search.service.js'

const QUERY_MAX = 200
const RESULT_LIMIT = 3
const COMPANY_WORDS_MAX = 4

const STOPWORDS = new Set([
  'a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'es', 'esa', 'esas', 'ese', 'eso',
  'esta', 'estas', 'este', 'estos', 'la', 'las', 'le', 'les', 'lo', 'los', 'mas',
  'mi', 'nos', 'o', 'para', 'por', 'que', 'se', 'son', 'su', 'sus', 'te', 'tu',
  'u', 'un', 'una', 'unas', 'unos', 'y', 'ya',
])

const QUERY_FILLERS = new Set([
  'alguien', 'alguna', 'algunas', 'alguno', 'algunos',
  'area', 'aspirante', 'aspirantes',
  'buen', 'buena', 'buenas', 'buenos',
  'busca', 'buscamos', 'buscan', 'buscar', 'buscas', 'busco', 'buscando',
  'candidato', 'candidatos',
  'como', 'conocimiento', 'conocimientos',
  'deseo', 'deseamos',
  'egresado', 'egresados', 'empresa', 'equipo',
  'estudiante', 'estudiantes',
  'gente', 'habilidad', 'habilidades',
  'maneja', 'manejan', 'manejar', 'manejando', 'manejo',
  'necesita', 'necesitamos', 'necesitan', 'necesitar', 'necesitas', 'necesito',
  'nivel',
  'perfil', 'perfiles', 'persona', 'personas',
  'queremos', 'quieres', 'quiero',
  'requiere', 'requieren', 'requiero', 'requerimos',
  'sepa', 'sepan', 'sepas',
  'tenga', 'tengas', 'tengan', 'tener', 'tiene', 'tienen',
  'vacante', 'vacantes',
])

const SECTION_ORDER = [
  'especialidad',
  'competencias',
  'experiencia',
  'certificaciones',
  'resumen',
  'hoja',
]

const SECTION_LABEL = {
  especialidad: 'la especialidad',
  competencias: 'competencias',
  experiencia: 'la experiencia',
  certificaciones: 'las certificaciones',
  resumen: 'el resumen',
  hoja: 'la hoja de vida',
}

const CANDIDATES_SQL = `
  WITH latest_kyc AS (
    SELECT DISTINCT ON (aspirant_profile_id)
      aspirant_profile_id,
      status
    FROM kyc_verifications
    ORDER BY aspirant_profile_id, requested_at DESC
  ),
  skills AS (
    SELECT aspirant_profile_id, array_agg(name ORDER BY created_at, name) AS skills
    FROM aspirant_competencies
    GROUP BY aspirant_profile_id
  ),
  experience_stats AS (
    SELECT
      aspirant_profile_id,
      COUNT(*)::int AS exp_count,
      string_agg(concat_ws(' ', title, organization, description), ' ') AS experience_text
    FROM work_experiences
    GROUP BY aspirant_profile_id
  ),
  cert_stats AS (
    SELECT
      aspirant_profile_id,
      COUNT(*)::int AS cert_count,
      string_agg(concat_ws(' ', name, issuer), ' ') AS certification_text
    FROM certifications
    GROUP BY aspirant_profile_id
  )
  SELECT
    p.id,
    p.full_name,
    p.headline,
    p.primary_specialty,
    p.cv_text,
    p.cv_stored_name,
    COALESCE(s.skills, ARRAY[]::varchar[]) AS skills,
    COALESCE(e.exp_count, 0) AS exp_count,
    COALESCE(e.experience_text, '') AS experience_text,
    COALESCE(c.cert_count, 0) AS cert_count,
    COALESCE(c.certification_text, '') AS certification_text
  FROM aspirant_profiles p
  JOIN latest_kyc k ON k.aspirant_profile_id = p.id AND k.status = 'verificado'
  LEFT JOIN skills s ON s.aspirant_profile_id = p.id
  LEFT JOIN experience_stats e ON e.aspirant_profile_id = p.id
  LEFT JOIN cert_stats c ON c.aspirant_profile_id = p.id
`

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function keywordTokens(value) {
  return [
    ...new Set(
      fold(value)
        .split(/[^a-z0-9+#]+/)
        .filter((word) => word.length >= 2 && !STOPWORDS.has(word)),
    ),
  ]
}

export function queryKeywords(value) {
  return keywordTokens(value).filter((word) => !QUERY_FILLERS.has(word))
}

function sectionText(row) {
  return {
    especialidad: row.primary_specialty,
    competencias: Array.isArray(row.skills) ? row.skills.join(' ') : '',
    experiencia: row.experience_text,
    certificaciones: row.certification_text,
    resumen: row.headline,
    hoja: row.cv_text,
  }
}

function wordSets(sections) {
  return Object.fromEntries(
    SECTION_ORDER.map((key) => [key, new Set(keywordTokens(sections[key]))]),
  )
}

function locate(word, sets) {
  return SECTION_ORDER.find((key) => sets[key].has(word)) || null
}

function joinSpanish(parts) {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  if (parts.length === 2) return `${parts[0]} y ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`
}

function capitalize(text) {
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function matchedCompetencies(search, skills) {
  const uniqueRequested = [
    ...new Set((search.competencies || []).map((item) => fold(item.name).trim()).filter(Boolean)),
  ]
  const have = new Set((skills || []).map((name) => fold(name).trim()).filter(Boolean))
  const matched = uniqueRequested.filter((name) => have.has(name)).length
  return { requested: uniqueRequested.length, matched }
}

function buildPhrase({ fullName, score, search, row, companyHits, queryHits, cvUnreadable }) {
  const competencies = matchedCompetencies(search, row.skills)
  const bits = []
  if (score.parts.formation > 0) bits.push('coincide en especialidad')
  else bits.push('la especialidad no coincide')
  if (competencies.requested > 0) {
    bits.push(`en ${competencies.matched} de ${competencies.requested} competencias`)
  }
  const experienceBit = !search.requiresExperience
    ? 'la búsqueda no exige experiencia'
    : Number(row.exp_count) >= 1
      ? 'tiene experiencia'
      : 'no tiene la experiencia pedida'
  const certificationBit = !search.requiresCertification
    ? 'la búsqueda no exige certificación'
    : Number(row.cert_count) >= 1
      ? 'tiene certificación'
      : 'no tiene la certificación pedida'
  if (experienceBit === 'tiene experiencia' && certificationBit === 'tiene certificación') {
    bits.push('tiene experiencia y certificación')
  } else {
    bits.push(experienceBit, certificationBit)
  }
  bits.push('está verificado')

  let phrase = `${fullName}, ${score.score}/100. ${capitalize(joinSpanish(bits))}.`
  phrase += mention('La descripción de la empresa menciona', companyHits)
  phrase += mention('Agregaste', queryHits)
  if (cvUnreadable) phrase += ' La hoja de vida no tiene texto que se pueda leer.'
  return phrase
}

function mention(prefix, hits) {
  if (!hits.length) return ''
  const grouped = new Map()
  for (const hit of hits) {
    const list = grouped.get(hit.section) || []
    list.push(hit.word)
    grouped.set(hit.section, list)
  }
  const sentences = [...grouped.entries()].map(([section, words]) => {
    return `${prefix} ${joinSpanish(words)} y aparece en ${SECTION_LABEL[section]}.`
  })
  return ` ${sentences.join(' ')}`
}

function hitsFor(words, sets, source) {
  return words
    .map((word) => {
      const section = locate(word, sets)
      return section ? { word, source, section } : null
    })
    .filter(Boolean)
}

function parseQuery(body) {
  requireJsonObject(body ?? {})
  if (body?.query === undefined || body?.query === null || body.query === '') return ''
  if (typeof body.query !== 'string') {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', [
      fieldError('query', 'El texto debe ser una cadena.'),
    ])
  }
  const query = body.query.trim()
  if (query.length > QUERY_MAX) {
    throw new ProfileError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados.', [
      fieldError('query', `No puede superar ${QUERY_MAX} caracteres.`),
    ])
  }
  return query
}

async function loadCompanyDescription(userId) {
  const result = await pool.query(
    `SELECT description FROM recruiter_profiles WHERE user_id = $1`,
    [userId],
  )
  return result.rows[0]?.description || ''
}

async function loadVerified(search) {
  const result = await pool.query(CANDIDATES_SQL)
  const rows = []
  for (const row of result.rows) {
    const cvText = await rememberCvText(row.id, row.cv_stored_name, row.cv_text)
    rows.push({ ...row, cv_text: cvText, skills: Array.isArray(row.skills) ? row.skills : [] })
  }
  return rows
    .map((row) => {
      const compatibility = compatibilityIndex({
        search,
        profile: {
          primarySpecialty: row.primary_specialty,
          competencyNames: row.skills,
          experienceCount: row.exp_count,
          certificationCount: row.cert_count,
          kycStatus: 'verificado',
        },
      })
      return { row, compatibility }
    })
    .sort((left, right) => {
      if (right.compatibility.score !== left.compatibility.score) {
        return right.compatibility.score - left.compatibility.score
      }
      const byName = left.row.full_name.localeCompare(right.row.full_name, 'es')
      if (byName !== 0) return byName
      return left.row.id < right.row.id ? -1 : 1
    })
}

export async function recommendCandidates(user, body) {
  const query = parseQuery(body)
  const { search } = await getSearch(user)
  if (!search) {
    throw new ProfileError(
      422,
      'SEARCH_REQUIRED',
      'Define la búsqueda antes de pedir una recomendación.',
    )
  }

  const companyDescription = await loadCompanyDescription(user.id)
  const companyWords = keywordTokens(companyDescription).slice(0, COMPANY_WORDS_MAX)
  const queryWords = queryKeywords(query)
  const ranked = await loadVerified(search)
  const matched = []

  for (const entry of ranked) {
    const sections = sectionText(entry.row)
    const sets = wordSets(sections)
    const queryHits = hitsFor(queryWords, sets, 'consulta')
    if (queryWords.length > 0 && queryHits.length === 0) continue
    const companyHits = hitsFor(companyWords, sets, 'empresa')
    const cvUnreadable = Boolean(entry.row.cv_stored_name) && !String(entry.row.cv_text || '').trim()
    matched.push({
      hitCount: queryHits.length,
      item: {
        id: entry.row.id,
        fullName: entry.row.full_name,
        compatibility: entry.compatibility,
        phrase: buildPhrase({
          fullName: entry.row.full_name,
          score: entry.compatibility,
          search,
          row: entry.row,
          companyHits,
          queryHits,
          cvUnreadable,
        }),
        matches: [...companyHits, ...queryHits],
        cvReadable: entry.row.cv_stored_name ? Boolean(String(entry.row.cv_text || '').trim()) : null,
      },
    })
  }

  matched.sort((left, right) => {
    if (right.hitCount !== left.hitCount) return right.hitCount - left.hitCount
    if (right.item.compatibility.score !== left.item.compatibility.score) {
      return right.item.compatibility.score - left.item.compatibility.score
    }
    const byName = left.item.fullName.localeCompare(right.item.fullName, 'es')
    if (byName !== 0) return byName
    return left.item.id < right.item.id ? -1 : 1
  })

  const items = matched.slice(0, RESULT_LIMIT).map((entry) => entry.item)

  let reason = null
  if (items.length === 0) reason = queryWords.length > 0 && ranked.length > 0 ? 'no_match' : 'empty'

  return {
    companyDescription: companyDescription || null,
    query,
    terms: queryWords,
    items,
    reason,
  }
}
