export const GRADUATION_YEAR_MIN = 1980
export const TECHNOLOGY_MAX = 10
export const TECHNOLOGY_NAME_MAX = 80
export const BOGOTA_TIME_ZONE = 'America/Bogota'

export const EMPLOYMENT_STATUSES = ['empleado_area', 'empleado_otra', 'independiente', 'buscando']
export const SECTORS = ['software', 'redes', 'datos', 'ciberseguridad', 'educacion', 'otro']

export function currentGraduationYear(date = new Date()) {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: BOGOTA_TIME_ZONE, year: 'numeric' }).format(date),
  )
}
