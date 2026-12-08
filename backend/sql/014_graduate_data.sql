-- Datos de caracterización del egresado. El estudiante deja estas columnas vacías.
-- El mes de alta sale de users.created_at. El corte del perfil sale de updated_at.

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS graduation_year SMALLINT,
  ADD COLUMN IF NOT EXISTS employment_status VARCHAR(40),
  ADD COLUMN IF NOT EXISTS sector VARCHAR(40),
  ADD COLUMN IF NOT EXISTS technologies TEXT[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_graduation_year'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_graduation_year
      CHECK (graduation_year IS NULL OR graduation_year BETWEEN 1980 AND 2100);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_employment_status'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_employment_status
      CHECK (
        employment_status IS NULL
        OR employment_status IN ('empleado_area', 'empleado_otra', 'independiente', 'buscando')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_aspirant_sector'
  ) THEN
    ALTER TABLE aspirant_profiles
      ADD CONSTRAINT chk_aspirant_sector
      CHECK (
        sector IS NULL
        OR sector IN ('software', 'redes', 'datos', 'ciberseguridad', 'educacion', 'otro')
      );
  END IF;
END $$;
