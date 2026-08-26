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
curl http://localhost:3001/api/v1/health
```

Respuesta esperada: `{"status":"ok","db":"up"}`.

## Qué no versionar

`.env`, `node_modules/` y `frontend/dist/`. Usa los `.env.example` como plantilla.
