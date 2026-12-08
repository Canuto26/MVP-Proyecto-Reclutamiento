-- Rol moderador. No tiene ficha y no sale en el registro público.
-- La revisión de evidencias se define aparte de este acceso.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_role'
  ) THEN
    ALTER TABLE users DROP CONSTRAINT chk_users_role;
  END IF;

  ALTER TABLE users
    ADD CONSTRAINT chk_users_role
    CHECK (role IN ('aspirante', 'reclutador', 'administrador', 'moderador'));
END $$;
