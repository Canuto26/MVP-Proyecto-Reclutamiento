-- Hoja de vida complementaria del aspirante. El archivo vive fuera de la base.

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_file_name TEXT;

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_stored_name TEXT;

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_size_bytes INTEGER;

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_uploaded_at TIMESTAMPTZ;
