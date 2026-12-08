-- La verificación humana agrega requiere_correccion y quién cerró el caso.
-- Verificado y rechazado cierran la solicitud. Requiere corrección la deja abierta.

ALTER TABLE kyc_verifications
  ADD COLUMN IF NOT EXISTS reviewer_user_id UUID REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

DO $$
DECLARE
  cons text;
BEGIN
  FOR cons IN
    SELECT con.conname
    FROM pg_constraint con
    WHERE con.conrelid = 'kyc_verifications'::regclass
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE kyc_verifications DROP CONSTRAINT %I', cons);
  END LOOP;
END $$;

ALTER TABLE kyc_verifications
  ADD CONSTRAINT kyc_verifications_status_check
  CHECK (
    status IN (
      'pendiente',
      'en_revision_interna',
      'verificado',
      'rechazado',
      'requiere_correccion'
    )
  );

DROP INDEX IF EXISTS idx_kyc_verifications_one_open;

CREATE UNIQUE INDEX idx_kyc_verifications_one_open
  ON kyc_verifications (aspirant_profile_id)
  WHERE status IN ('pendiente', 'en_revision_interna', 'requiere_correccion');

COMMENT ON TABLE kyc_verifications IS
  'Solicitudes de verificación. El sistema deja en_revision_interna o requiere_correccion. Solo el moderador escribe verificado o rechazado.';
