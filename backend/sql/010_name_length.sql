-- El nombre de la persona queda en 150 caracteres. Correo, empresa y cargo ya tenían su tope.

ALTER TABLE aspirant_profiles
  ALTER COLUMN full_name TYPE VARCHAR(150);

ALTER TABLE recruiter_profiles
  ALTER COLUMN contact_name TYPE VARCHAR(150);
