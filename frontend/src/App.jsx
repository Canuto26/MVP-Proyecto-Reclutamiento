import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { HomeAspirantePage } from './pages/auth/HomeAspirantePage.jsx'
import { HomeReclutadorPage } from './pages/auth/HomeReclutadorPage.jsx'
import { LandingPage } from './pages/auth/LandingPage.jsx'
import { LoginPage } from './pages/auth/LoginPage.jsx'
import { RecoverPage } from './pages/auth/RecoverPage.jsx'
import { RegisterAspirantePage } from './pages/auth/RegisterAspirantePage.jsx'
import { RegisterReclutadorPage } from './pages/auth/RegisterReclutadorPage.jsx'
import { RolePage } from './pages/auth/RolePage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RolePage />} />
        <Route path="/registro/aspirante" element={<RegisterAspirantePage />} />
        <Route path="/registro/reclutador" element={<RegisterReclutadorPage />} />
        <Route path="/recuperar" element={<RecoverPage />} />
        <Route path="/inicio/aspirante" element={<HomeAspirantePage />} />
        <Route path="/inicio/reclutador" element={<HomeReclutadorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
