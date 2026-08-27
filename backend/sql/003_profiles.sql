-- 3.2.1 — Modelo de datos de perfil (ER 2.2.1, incremento 2)
-- Las tablas users / aspirant_profiles / recruiter_profiles ya existen (001_auth.sql).
-- Este archivo añade hijos 1:N del aspirante y CHECK de catálogos.
-- completeness_pct: el recálculo (básico / completo mínimo) es de 3.2.2.
-- recruiter_interests queda para 3.4. kyc_verifications: 004_kyc.sql (3.3.1).

CREATE TABLE IF NOT EXISTS aspirant_competencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aspirant_profile_id UUID NOT NULL REFERENCES aspirant_profiles (id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  level VARCHAR(20) NOT NULL CHECK (level IN ('basico', 'intermedio', 'avanzado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (aspirant_profile_id, name)
);

CREATE TABLE IF NOT EXISTS work_experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aspirant_profile_id UUID NOT NULL REFERENCES aspirant_profiles (id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  organization VARCHAR(200) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aspirant_profile_id UUID NOT NULL REFERENCES aspirant_profiles (id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  issuer VARCHAR(200) NOT NULL,
  year_earned SMALLINT NOT NULL,
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (year_earned BETWEEN 1980 AND 2100)
);

CREATE INDEX IF NOT EXISTS idx_aspirant_competencies_profile
  ON aspirant_competencies (aspirant_profile_id);
CREATE INDEX IF NOT EXISTS idx_work_experiences_profile
  ON work_experiences (aspirant_profile_id);
CREATE INDEX IF NOT EXISTS idx_certifications_profile
  ON certifications (aspirant_profile_id);
CREATE INDEX IF NOT EXISTS idx_aspirant_profiles_specialty
  ON aspirant_profiles (primary_specialty);
CREATE INDEX IF NOT EXISTS idx_aspirant_profiles_availability
  ON aspirant_profiles (availability_status);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_availability'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_availability
      CHECK (
        availability_status IS NULL
        OR availability_status IN ('disponible', 'abierto', 'no_disponible')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_work_modality'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_work_modality
      CHECK (
        work_modality IS NULL
        OR work_modality IN ('remoto', 'hibrido', 'presencial')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_completeness_pct'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_completeness_pct
      CHECK (completeness_pct BETWEEN 0 AND 100);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_recruiter_org_type'
  ) THEN
    ALTER TABLE recruiter_profiles
      ADD CONSTRAINT chk_recruiter_org_type
      CHECK (
        org_type IS NULL
        OR org_type IN ('empresa', 'startup', 'microempresa', 'otro')
      );
  END IF;
END $$;

COMMENT ON TABLE aspirant_competencies IS
  'Competencias del aspirante. Tope de negocio ~15 filas (se valida en API 3.2.2).';
COMMENT ON TABLE work_experiences IS
  'Experiencia laboral, prácticas o proyectos. end_date NULL = vigente.';
COMMENT ON TABLE certifications IS
  'Certificaciones con evidencia por URL (sin upload de archivo en el MVP).';
COMMENT ON COLUMN aspirant_profiles.completeness_pct IS
  '0–100. Regla UX 2.1.2: básico = headline + specialty + ≥1 competencia + availability; completo mínimo = básico + (≥1 experiencia O ≥1 certificación). Recalcular en 3.2.2.';
