-- 5.4.1 rol administrador. No tiene ficha: solo cambia el valor permitido en users.role.

DO $$
DECLARE
  old_name text;
BEGIN
  SELECT con.conname
    INTO old_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
  JOIN pg_attribute att
    ON att.attrelid = con.conrelid
   AND att.attnum = ANY (con.conkey)
  WHERE nsp.nspname = 'public'
    AND rel.relname = 'users'
    AND con.contype = 'c'
    AND att.attname = 'role'
    AND con.conname <> 'chk_users_role';

  IF old_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', old_name);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_role'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT chk_users_role
      CHECK (role IN ('aspirante', 'reclutador', 'administrador'));
  END IF;
END $$;
