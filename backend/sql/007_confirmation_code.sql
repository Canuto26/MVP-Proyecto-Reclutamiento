-- Intentos del código de confirmación. Al llegar al límite el código queda inutilizado.

ALTER TABLE email_confirmation_tokens
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
