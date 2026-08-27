Ñimport { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthBootstrap } from './components/auth/AuthBootstrap.jsx'
import { RedirectIfAuthed, RequireRole } from './components/auth/RequireRole.jsx'
import { HomeAspirantePage } from './pages/auth/HomeAspirantePage.jsx'
import { HomeReclutadorPage } from './pages/auth/HomeReclutadorPage.jsx'
import { LandingPage } from './pages/auth/LandingPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { RecoverPage } from './pages/auth/RecoverPage.jsx'
import { RegisterAspirantePage } from './pages/auth/RegisterAspirantePage.jsx'
import { RegisterReclutadorPage } from './pages/auth/RegisterReclutadorPage.jsx'
import { RolePage } from './pages/auth/RolePage.jsx'
import { ModulePlaceholder } from './pages/ModulePlaceholder.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <AuthBootstrap>
        <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            <RedirectIfAuthed>
              <LoginPage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/registro"
          element={
            <RedirectIfAuthed>
              <RolePage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/registro/aspirante"
          element={
            <RedirectIfAuthed>
              <RegisterAspirantePage />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/registro/reclutador"
          element={
            <RedirectIfAuthed>
              <RegisterReclutadorPage />
            </RedirectIfAuthed>
          }
        />
        <Route path="/recuperar" element={<RecoverPage />} />
        <Route
          path="/inicio/aspirante"
          element={
            <RequireRole role="aspirante">
              <HomeAspirantePage />
            </RequireRole>
          }
        />
        <Route
          path="/inicio/reclutador"
          element={
            <RequireRole role="reclutador">
              <HomeReclutadorPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil"
          element={
            <RequireRole role="aspirante">
              <ModulePlaceholder
                tag="P1 · Onboarding"
                title="Completar perfil"
                wbs="3.2"
                backTo="/inicio/aspirante"
                backLabel="Volver al inicio"
              />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/editor"
          element={
            <RequireRole role="aspirante">
              <ModulePlaceholder
                tag="P2 · Editor"
                title="Editor de perfil"
                wbs="3.2"
                backTo="/inicio/aspirante"
                backLabel="Volver al inicio"
              />
            </RequireRole>
          }
        />
        <Route
          path="/empresa"
          element={
            <RequireRole role="reclutador">
              <ModulePlaceholder
                tag="P7 · Empresa"
                title="Datos de empresa"
                wbs="3.2"
                backTo="/inicio/reclutador"
                backLabel="Volver al inicio"
              />
            </RequireRole>
          }
        />
        <Route
          path="/candidatos"
          element={
            <RequireRole role="reclutador">
              <ModulePlaceholder
                tag="D1 · Candidatos"
                title="Explorar candidatos"
                wbs="3.4"
                backTo="/inicio/reclutador"
                backLabel="Volver al inicio"
              />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthBootstrap>
    </BrowserRouter>
  )
}
