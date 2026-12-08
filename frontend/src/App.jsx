import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthBootstrap } from './components/auth/AuthBootstrap.jsx'
import { RedirectIfAuthed, RequireReadyForKyc, RequireRole } from './components/auth/RequireRole.jsx'
import {
  CharacterizationGroupPage,
  CharacterizationPage,
  CharacterizationRecruitersPage,
} from './pages/admin/CharacterizationPage.jsx'
import { HomeAspirantePage } from './pages/auth/HomeAspirantePage.jsx'
import { ModeratorPanelPage } from './pages/auth/ModeratorPanelPage.jsx'
import { HomeReclutadorPage } from './pages/auth/HomeReclutadorPage.jsx'
import { LandingPage } from './pages/auth/LandingPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { PrivacyNoticePage } from './pages/auth/PrivacyNoticePage.jsx'
import { RecoverPage } from './pages/auth/RecoverPage.jsx'
import { RegisterAspirantePage } from './pages/auth/RegisterAspirantePage.jsx'
import { RegisterReclutadorPage } from './pages/auth/RegisterReclutadorPage.jsx'
import { RolePage } from './pages/auth/RolePage.jsx'
import { CandidateDetailPage } from './pages/dashboard/CandidateDetailPage.jsx'
import { CandidateInterestPage } from './pages/dashboard/CandidateInterestPage.jsx'
import { CandidatesPage } from './pages/dashboard/CandidatesPage.jsx'
import { InterestsPage } from './pages/dashboard/InterestsPage.jsx'
import { SearchPage } from './pages/dashboard/SearchPage.jsx'
import { KycFallbackPage } from './pages/kyc/KycFallbackPage.jsx'
import { KycResultPage } from './pages/kyc/KycResultPage.jsx'
import { KycSourcesPage } from './pages/kyc/KycSourcesPage.jsx'
import { KycStartPage } from './pages/kyc/KycStartPage.jsx'
import { KycStatusPage } from './pages/kyc/KycStatusPage.jsx'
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
        <Route path="/aviso" element={<PrivacyNoticePage />} />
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
          path="/inicio/moderador"
          element={
            <RequireRole role="moderador">
              <ModeratorPanelPage />
            </RequireRole>
          }
        />
        <Route
          path="/inicio/administrador"
          element={
            <RequireRole role="administrador">
              <CharacterizationPage />
            </RequireRole>
          }
        />
        <Route
          path="/inicio/administrador/reclutadores"
          element={
            <RequireRole role="administrador">
              <CharacterizationRecruitersPage />
            </RequireRole>
          }
        />
        <Route
          path="/inicio/administrador/:academicStatus"
          element={
            <RequireRole role="administrador">
              <CharacterizationGroupPage />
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
                <KycStartPage />
              </RequireReadyForKyc>
            </RequireRole>
          }
        />
        <Route
          path="/kyc/fuentes"
          element={
            <RequireRole role="aspirante">
              <RequireReadyForKyc>
                <KycSourcesPage />
              </RequireReadyForKyc>
            </RequireRole>
          }
        />
        <Route
          path="/kyc/interna"
          element={
            <RequireRole role="aspirante">
              <RequireReadyForKyc>
                <KycFallbackPage />
              </RequireReadyForKyc>
            </RequireRole>
          }
        />
        <Route
          path="/kyc/estado"
          element={
            <RequireRole role="aspirante">
              <KycStatusPage />
            </RequireRole>
          }
        />
        <Route
          path="/kyc/resultado"
          element={
            <RequireRole role="aspirante">
              <KycResultPage />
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
          path="/busqueda"
          element={
            <RequireRole role="reclutador">
              <SearchPage />
            </RequireRole>
          }
        />
        <Route
          path="/recomendaciones"
          element={<Navigate to="/candidatos" replace state={{ recommend: true }} />}
        />
        <Route
          path="/candidatos"
          element={
            <RequireRole role="reclutador">
              <CandidatesPage />
            </RequireRole>
          }
        />
        <Route
          path="/candidatos/:profileId/interes"
          element={
            <RequireRole role="reclutador">
              <CandidateInterestPage />
            </RequireRole>
          }
        />
        <Route
          path="/candidatos/:profileId"
          element={
            <RequireRole role="reclutador">
              <CandidateDetailPage />
            </RequireRole>
          }
        />
        <Route
          path="/intereses"
          element={
            <RequireRole role="reclutador">
              <InterestsPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthBootstrap>
    </BrowserRouter>
  )
}
