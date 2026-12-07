-- Perfil de búsqueda del reclutador. Una ficha por empresa, distinta del interés sobre una persona.

CREATE TABLE IF NOT EXISTS recruiter_searches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recruiter_profile_id UUID NOT NULL UNIQUE REFERENCES recruiter_profiles (id) ON DELETE CASCADE,
  specialty VARCHAR(120) NOT NULL,
  work_modality VARCHAR(20) NOT NULL,
  availability_status VARCHAR(30) NOT NULL,
  requires_experience BOOLEAN NOT NULL DEFAULT FALSE,
  requires_certification BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_search_modality CHECK (work_modality IN ('remoto', 'hibrido', 'presencial')),
  CONSTRAINT chk_search_availability CHECK (
    availability_status IN ('disponible', 'abierto', 'no_disponible')
  )
);

CREATE TABLE IF NOT EXISTS recruiter_search_competencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  search_id UUID NOT NULL REFERENCES recruiter_searches (id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  level VARCHAR(20) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_search_competency_level CHECK (level IN ('basico', 'intermedio', 'avanzado')),
  CONSTRAINT uq_search_competency_name UNIQUE (search_id, name)
);

CREATE INDEX IF NOT EXISTS idx_recruiter_search_competencies_search
  ON recruiter_search_competencies (search_id, created_at);

COMMENT ON TABLE recruiter_searches IS
  'Criterios de lo que busca el reclutador. No es el mensaje de interés sobre un aspirante.';
