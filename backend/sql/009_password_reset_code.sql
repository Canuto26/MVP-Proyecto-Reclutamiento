-- Intentos del código de recuperación. Al llegar al límite el código queda inutilizado.

ALTER TABLE password_reset_tokens
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
