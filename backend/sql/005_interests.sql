-- 3.4.3 — Interés del reclutador (ER 2.2.1, incremento 4 / H-01)
-- GET listado y filtros ya están en 3.4.1 / 3.4.2.

CREATE TABLE IF NOT EXISTS recruiter_interests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recruiter_profile_id UUID NOT NULL REFERENCES recruiter_profiles (id) ON DELETE CASCADE,
  aspirant_profile_id UUID NOT NULL REFERENCES aspirant_profiles (id) ON DELETE CASCADE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recruiter_interests_recruiter_created
  ON recruiter_interests (recruiter_profile_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recruiter_interests_aspirant
  ON recruiter_interests (aspirant_profile_id);

COMMENT ON TABLE recruiter_interests IS
  'Eventos de interés del reclutador sobre un aspirante. La nota es interna (no visible al aspirante en el MVP).';
