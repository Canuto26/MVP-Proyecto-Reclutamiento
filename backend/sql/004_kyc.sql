-- 3.3.1 día 1 — solicitudes KYC (ER 2.2.1, incremento 3)
-- no_solicitado no se guarda: se deriva cuando el perfil no tiene filas.
-- Consulta de fuentes (stubs): 3.3.2. Resolución verificado/rechazado: 3.3.3.

CREATE TABLE IF NOT EXISTS kyc_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aspirant_profile_id UUID NOT NULL REFERENCES aspirant_profiles (id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL CHECK (
    status IN ('pendiente', 'en_revision_interna', 'verificado', 'rechazado')
  ),
  source VARCHAR(20) CHECK (
    source IS NULL
    OR source IN ('linkedin', 'github', 'interna', 'mixta')
  ),
  rejection_reason TEXT,
  result_payload JSONB,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_kyc_verifications_profile_requested
  ON kyc_verifications (aspirant_profile_id, requested_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_kyc_verifications_one_open
  ON kyc_verifications (aspirant_profile_id)
  WHERE status IN ('pendiente', 'en_revision_interna');

COMMENT ON TABLE kyc_verifications IS
  'Solicitudes de verificación del aspirante. status de fila: pendiente | en_revision_interna | verificado | rechazado. El perfil expone no_solicitado si no hay filas.';
COMMENT ON COLUMN kyc_verifications.result_payload IS
  'Detalle interno (reglas / APIs). No se expone crudo al cliente en GET KYC.';
