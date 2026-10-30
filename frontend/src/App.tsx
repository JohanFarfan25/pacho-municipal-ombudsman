import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { InstitutionalSettingsProvider } from './context/InstitutionalSettingsContext';
import AppRoutes from './routes/AppRoutes';

function App() {
  return (
    <BrowserRouter>
      <InstitutionalSettingsProvider>
        <AuthProvider>
          <AccessibilityProvider>
            <ConfirmProvider>
              <AppRoutes />
            </ConfirmProvider>
          </AccessibilityProvider>
        </AuthProvider>
      </InstitutionalSettingsProvider>
    </BrowserRouter>
  );
}

export default App;