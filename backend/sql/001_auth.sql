-- 3.1.3 día 1 — tablas Auth + perfiles mínimos (ER 2.2.1)
-- sessions y password_reset_tokens: día 2

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('aspirante', 'reclutador')),
  consent_accepted_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS aspirant_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  full_name VARCHAR(200) NOT NULL,
  academic_status VARCHAR(20) NOT NULL CHECK (academic_status IN ('estudiante', 'egresado')),
  program VARCHAR(200) NOT NULL,
  headline TEXT,
  city VARCHAR(120),
  primary_specialty VARCHAR(120),
  availability_status VARCHAR(30),
  work_modality VARCHAR(20),
  linkedin_url TEXT,
  github_url TEXT,
  portfolio_url TEXT,
  completeness_pct SMALLINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recruiter_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  contact_name VARCHAR(200) NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  contact_role VARCHAR(120),
  org_type VARCHAR(40),
  zone VARCHAR(120),
  website_url TEXT,
  description VARCHAR(280),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_aspirant_profiles_user_id ON aspirant_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_profiles_user_id ON recruiter_profiles (user_id);
