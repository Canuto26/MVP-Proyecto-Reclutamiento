-- Texto plano de la hoja de vida. Sirve para buscar palabras en la recomendación.
-- No cambia el estado de verificación.

ALTER TABLE aspirant_profiles
  ADD COLUMN IF NOT EXISTS cv_text TEXT;

COMMENT ON COLUMN aspirant_profiles.cv_text IS
  'Texto plano extraído del PDF, recortado. Vacío si el archivo no tiene texto seleccionable. No decide la verificación.';
