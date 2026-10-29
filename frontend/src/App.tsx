import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AccessibilityProvider } from './context/AccessibilityContext'
import { InstitutionalSettingsProvider } from './context/InstitutionalSettingsContext'
import { ConfirmProvider } from './context/ConfirmContext'
import { PublicLayout } from './components/layout/PublicLayout'
import { SiteNotification } from './components/common/SiteNotification'
import { HomePage } from './pages/public/HomePage'
import { PqrsdFilingPage } from './pages/public/PqrsdFilingPage'
import { PqrsdStatusPage } from './pages/public/PqrsdStatusPage'
import TransparencyPage from './pages/public/TransparencyPage'
import NormativityPage from './pages/public/NormativityPage'
import OpenDataPage from './pages/public/OpenDataPage'
import SitemapPage from './pages/public/SitemapPage'
import InstitutionalPage from './pages/public/InstitutionalPage'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <InstitutionalSettingsProvider>
          <AccessibilityProvider>
            <ConfirmProvider>
              <SiteNotification />
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/pqrsd" element={<PqrsdFilingPage />} />
                  <Route path="/pqrsd/consulta" element={<PqrsdStatusPage />} />
                  <Route path="/transparencia" element={<TransparencyPage />} />
                  <Route path="/normatividad" element={<NormativityPage />} />
                  <Route path="/datos-abiertos" element={<OpenDataPage />} />
                  <Route path="/mapa-del-sitio" element={<SitemapPage />} />
                  <Route path="/:slug" element={<InstitutionalPage />} />
                </Route>
              </Routes>
            </ConfirmProvider>
          </AccessibilityProvider>
        </InstitutionalSettingsProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
