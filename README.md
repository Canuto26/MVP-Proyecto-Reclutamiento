# MVP Proyecto Reclutamiento

Plataforma web de verificación de competencias técnicas (Apto.) para estudiantes y egresados de Ingeniería de Sistemas, Universidad de Cundinamarca (Ubaté).

Monorepo del MVP: **React (Vite)** + **Express** + **PostgreSQL**.

## Estructura

```text
frontend/     App Vite + React (puerto 5173)
backend/      API Express `/api/v1` (puerto 3001)
prototipo/    Prototipo HTML de referencia (Fase 2)
```

## Requisitos

- Node.js 20.19+ o 22.12+
- PostgreSQL 18 en `localhost:5432`
- Base y usuario `apto` (locales; no se suben a GitHub)

## Arranque local

Copia las variables de entorno:

```powershell
copy frontend\.env.example frontend\.env
copy backend\.env.example backend\.env
```

Instala dependencias y levanta cada capa en su carpeta:

```powershell
cd frontend
npm install
npm run dev
```

```powershell
cd backend
npm install
npm run dev
```

Aplica el esquema Auth (una vez, PostgreSQL local):

```powershell
cd backend
npm run db:migrate
```

Comprueba la API:

```powershell
curl.exe http://localhost:3001/api/v1/health
```

Respuesta esperada: `{"status":"ok","db":"up"}`.

## Despliegue piloto (3.6.1)

Hosting: **Vercel** (carpeta `frontend/`) + **Render** (carpeta `backend/` y PostgreSQL). Guía paso a paso en Notion **WBS 3.6.1**. Hay que **subir a GitHub** los cambios de PaaS (`0.0.0.0`, SSL, `frontend/vercel.json`) antes de conectar los servicios.

No subas `.env`. En Render: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, `KYC_SOURCES_MODE=stub`. En Vercel: `VITE_API_URL` (URL de la API en Render, sin `/api/v1`).

## Perfil propio (API 3.2.2)

Las pantallas P1–P7 se cablean en **3.2.3**. Mientras tanto puedes probar el CRUD con `curl.exe` (en PowerShell, `curl` es otro comando).

```powershell
# Login (guarda el token)
$login = curl.exe -s -X POST http://localhost:3001/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"tu-aspirante@correo","password":"tu-clave"}' | ConvertFrom-Json
$token = $login.token

# Perfil + completitud (flags, readyForKyc, listas de hijos)
curl.exe -s http://localhost:3001/api/v1/aspirante/perfil `
  -H "Authorization: Bearer $token"

# Alta de competencia → 201; tope 15 → 422 COMPETENCY_LIMIT
curl.exe -s -X POST http://localhost:3001/api/v1/aspirante/competencias `
  -H "Authorization: Bearer $token" -H "Content-Type: application/json" `
  -d '{"name":"React","level":"intermedio"}'

# Experiencia vigente (endDate null) y certificación por URL
curl.exe -s -X POST http://localhost:3001/api/v1/aspirante/experiencias `
  -H "Authorization: Bearer $token" -H "Content-Type: application/json" `
  -d '{"title":"Practicante","organization":"UCundinamarca","startDate":"2025-01-15","endDate":null}'

curl.exe -s -X POST http://localhost:3001/api/v1/aspirante/certificaciones `
  -H "Authorization: Bearer $token" -H "Content-Type: application/json" `
  -d '{"name":"AWS CCP","issuer":"Amazon","yearEarned":2024,"evidenceUrl":"https://example.com/badge"}'

# Recurso inexistente o de otro usuario → 404 NOT_FOUND
curl.exe -s -X DELETE http://localhost:3001/api/v1/aspirante/competencias/00000000-0000-4000-8000-000000000000 `
  -H "Authorization: Bearer $token"
```

`GET /api/v1/auth/me` incluye `completenessPct`, `readyForKyc`, `tier` y `flags` en `profileSummary` (aspirante). El reclutador usa `GET|PATCH /api/v1/reclutador/perfil`.

## Listado de candidatos (API 3.4.1 / 3.4.2)

La pantalla D1 se cablea en **3.4.3**. El reclutador lista perfiles con paginación (`page`, `limit` máx. 50) y orden: verificados disponibles → verificados abiertos → pendientes → resto.

Filtros query (AND, CA-D2): `specialty`, `availability`, `kycStatus`, `modality`, `experience` (`sin` \| `practica` \| `0-1` \| `1-3` \| `3plus`, aprox. por fechas de experiencia) y `q` (nombre, headline o skill). `kycStatus=pendiente` incluye `en_revision_interna`. Sin matches: `items: []` y `total: 0`.

```powershell
$loginRec = curl.exe -s -X POST http://localhost:3001/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"tu-reclutador@correo","password":"tu-clave"}' | ConvertFrom-Json
$tokenRec = $loginRec.token

curl.exe -s "http://localhost:3001/api/v1/reclutador/candidatos?page=1&limit=20" `
  -H "Authorization: Bearer $tokenRec"

curl.exe -s "http://localhost:3001/api/v1/reclutador/candidatos?specialty=Desarrollo%20web&availability=disponible&kycStatus=verificado" `
  -H "Authorization: Bearer $tokenRec"

# Ficha (D2) e interés (D3 / H-01)
curl.exe -s "http://localhost:3001/api/v1/reclutador/candidatos/<profile-uuid>" `
  -H "Authorization: Bearer $tokenRec"

curl.exe -s -X POST "http://localhost:3001/api/v1/reclutador/candidatos/<profile-uuid>/interes" `
  -H "Authorization: Bearer $tokenRec" -H "Content-Type: application/json" `
  -d '{"note":"Perfil alineado a práctica frontend"}'

curl.exe -s http://localhost:3001/api/v1/reclutador/intereses `
  -H "Authorization: Bearer $tokenRec"
```

Aspirante → **403** `FORBIDDEN_ROLE`. Sin token → **401**. Valor de filtro inválido → **400**. Cada ítem trae `id` (perfil), nombre, headline, especialidad, disponibilidad, `kycStatus`, `kycSource`, `skills` y modalidad. El listado **no** expone email. La ficha y `GET /intereses` incluyen el correo de login **solo** después de que ese reclutador registre interés (H-03). Nunca se expone `result_payload` de KYC.

## Qué no versionar

`.env`, `node_modules/` y `frontend/dist/`. Usa los `.env.example` como plantilla.
