import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthBootstrap } from './components/auth/AuthBootstrap.jsx'
import { RedirectIfAuthed, RequireReadyForKyc, RequireRole } from './components/auth/RequireRole.jsx'
import { HomeAspirantePage } from './pages/auth/HomeAspirantePage.jsx'
import { HomeReclutadorPage } from './pages/auth/HomeReclutadorPage.jsx'
import { LandingPage } from './pages/auth/LandingPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { RecoverPage } from './pages/auth/RecoverPage.jsx'
import { RegisterAspirantePage } from './pages/auth/RegisterAspirantePage.jsx'
import { RegisterReclutadorPage } from './pages/auth/RegisterReclutadorPage.jsx'
import { RolePage } from './pages/auth/RolePage.jsx'
import { ModulePlaceholder } from './pages/ModulePlaceholder.jsx'
import { CertificationsPage } from './pages/perfiles/CertificationsPage.jsx'
import { CompanyPage } from './pages/perfiles/CompanyPage.jsx'
import { CompetenciesPage } from './pages/perfiles/CompetenciesPage.jsx'
import { ExperiencesPage } from './pages/perfiles/ExperiencesPage.jsx'
import { OnboardingPage } from './pages/perfiles/OnboardingPage.jsx'
import { ProfileEditorPage } from './pages/perfiles/ProfileEditorPage.jsx'
import { ProfilePreviewPage } from './pages/perfiles/ProfilePreviewPage.jsx'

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
              <OnboardingPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/editor"
          element={
            <RequireRole role="aspirante">
              <ProfileEditorPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/competencias"
          element={
            <RequireRole role="aspirante">
              <CompetenciesPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/experiencia"
          element={
            <RequireRole role="aspirante">
              <ExperiencesPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/certificaciones"
          element={
            <RequireRole role="aspirante">
              <CertificationsPage />
            </RequireRole>
          }
        />
        <Route
          path="/perfil/vista-previa"
          element={
            <RequireRole role="aspirante">
              <ProfilePreviewPage />
            </RequireRole>
          }
        />
        <Route
          path="/kyc"
          element={
            <RequireRole role="aspirante">
              <RequireReadyForKyc>
                <ModulePlaceholder
                  tag="K1 · Verificación"
                  title="Solicitar verificación"
                  wbs="3.3"
                  backTo="/perfil/editor"
                  backLabel="Volver al editor"
                />
              </RequireReadyForKyc>
            </RequireRole>
          }
        />
        <Route
          path="/empresa"
          element={
            <RequireRole role="reclutador">
              <CompanyPage />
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
