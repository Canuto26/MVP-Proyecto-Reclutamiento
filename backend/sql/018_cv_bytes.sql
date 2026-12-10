-- El PDF vive en la base. El disco de Render se borra en cada despliegue.

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_bytes BYTEA;
