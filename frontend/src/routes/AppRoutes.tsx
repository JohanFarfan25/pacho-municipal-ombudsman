import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import ProtectedRoute from './ProtectedRoute';

// Layout público
import { SkipLink } from '../components/common/SkipLink';
import { GovCoBar } from '../components/common/GovCoBar';
import { Header } from '../components/common/Header';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { SiteNotification } from '../components/common/SiteNotification';
import { FooterLogosModule } from '../components/common/FooterLogosModule';
import { ScrollToHash } from '../components/common/ScrollToHash';

// Páginas públicas (lazy load)
// Public pages — HomePage/PqrsdFilingPage/PqrsdStatusPage use named exports
const HomePage = lazy(() => import('../pages/public/HomePage').then(m => ({ default: m.HomePage })));
const PqrsdFilingPage = lazy(() => import('../pages/public/PqrsdFilingPage').then(m => ({ default: m.PqrsdFilingPage })));
const PqrsdStatusPage = lazy(() => import('../pages/public/PqrsdStatusPage').then(m => ({ default: m.PqrsdStatusPage })));
// These pages use default exports
const TransparencyPage = lazy(() => import('../pages/public/TransparencyPage'));
const NormativityPage = lazy(() => import('../pages/public/NormativityPage'));
const OpenDataPage = lazy(() => import('../pages/public/OpenDataPage'));
const SitemapPage = lazy(() => import('../pages/public/SitemapPage'));
const InstitutionalPage = lazy(() => import('../pages/public/InstitutionalPage'));

// Admin pages — all use default exports
const AdminLoginPage = lazy(() => import('../pages/admin/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminPqrsdPage = lazy(() => import('../pages/admin/AdminPqrsdPage'));
const AdminPagesPage = lazy(() => import('../pages/admin/AdminPagesPage'));
const AdminPageEditorPage = lazy(() => import('../pages/admin/AdminPageEditorPage'));
const AdminMenusPage = lazy(() => import('../pages/admin/AdminMenusPage'));
const AdminCategoriesPage = lazy(() => import('../pages/admin/AdminCategoriesPage'));
const AdminNotificationsPage = lazy(() => import('../pages/admin/AdminNotificationsPage'));
const AdminFooterLogosPage = lazy(() => import('../pages/admin/AdminFooterLogosPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminDocumentsPage = lazy(() => import('../pages/admin/AdminDocumentsPage'));
const AdminMediaPage = lazy(() => import('../pages/admin/AdminMediaPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminRolesPage = lazy(() => import('../pages/admin/AdminRolesPage'));
const AdminAuditLogsPage = lazy(() => import('../pages/admin/AdminAuditLogsPage'));

const PageLoader: React.FC = () => (
    <div className="flex justify-center items-center min-h-64 py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-pacho-green border-t-transparent"></div>
    </div>
);

// Layout público envolvente
const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="min-h-screen flex flex-col">
        <ScrollToHash />
        <SkipLink />
        {/* Bloque superior fijo: GOV.CO, encabezado y navbar permanecen visibles al hacer scroll.
            ScrollToHash mide su altura (data-sticky-header) para no tapar la sección destino. */}
        <div className="sticky top-0 z-40 shadow-md" data-sticky-header>
            <GovCoBar />
            <Header />
            <Navbar />
        </div>
        <SiteNotification />
        <main id="main-content" className="flex-1">
            {children}
        </main>
        <FooterLogosModule />
        <Footer />
    </div>
);

const AppRoutes: React.FC = () => {
    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                {/* ===== RUTAS PÚBLICAS ===== */}
                <Route
                    path="/"
                    element={
                        <PublicLayout>
                            <HomePage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/pqrsd"
                    element={
                        <PublicLayout>
                            <PqrsdFilingPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/pqrsd/consulta"
                    element={
                        <PublicLayout>
                            <PqrsdStatusPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/transparencia"
                    element={
                        <PublicLayout>
                            <TransparencyPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/normatividad"
                    element={
                        <PublicLayout>
                            <NormativityPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/datos-abiertos"
                    element={
                        <PublicLayout>
                            <OpenDataPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/mapa-del-sitio"
                    element={
                        <PublicLayout>
                            <SitemapPage />
                        </PublicLayout>
                    }
                />
                {/* Rutas genéricas para cualquier página creada desde Admin > Páginas y
            vinculada a un ítem de menú (ver AdminMenusPage / MenuController):
            un ítem de nivel superior navega a /slug; uno de submenú anida bajo
            el segmento de su padre, /padre/slug (ej. /institucional/nuestra-entidad).
            React Router prioriza los segmentos estáticos de arriba sobre estas
            rutas dinámicas, así que no interfieren entre sí. */}
                <Route
                    path="/:menuSlug/:slug"
                    element={
                        <PublicLayout>
                            <InstitutionalPage />
                        </PublicLayout>
                    }
                />
                <Route
                    path="/:slug"
                    element={
                        <PublicLayout>
                            <InstitutionalPage />
                        </PublicLayout>
                    }
                />

                {/* ===== RUTA DE LOGIN ADMIN (sin layout público) ===== */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

                {/* ===== RUTAS PROTEGIDAS ADMIN ===== */}
                {/* Dashboard: cualquier usuario autenticado activo; cada acceso rápido
            que muestra ya se filtra por permiso dentro de la propia página. */}
                <Route element={<ProtectedRoute />}>
                    <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                </Route>

                {/* Cada ruta exige el mismo permiso que exige su endpoint equivalente
            en el backend (ver routes/api.php) — no un rol fijo, para que un
            rol nuevo con permisos parciales entre solo a lo que le corresponde. */}
                <Route element={<ProtectedRoute requiredPermission="pqrsd.view" />}>
                    <Route path="/admin/pqrsd" element={<AdminPqrsdPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="pages.view" />}>
                    <Route path="/admin/paginas" element={<AdminPagesPage />} />
                    <Route element={<ProtectedRoute requiredPermission="pages.create" />}>
                        <Route path="/admin/paginas/nueva" element={<AdminPageEditorPage />} />
                    </Route>
                    <Route path="/admin/paginas/:id" element={<AdminPageEditorPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="menus.manage" />}>
                    <Route path="/admin/menus" element={<AdminMenusPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="categories.manage" />}>
                    <Route path="/admin/categorias" element={<AdminCategoriesPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="notifications.manage" />}>
                    <Route path="/admin/notificaciones" element={<AdminNotificationsPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="footer_logos.manage" />}>
                    <Route path="/admin/logos" element={<AdminFooterLogosPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="settings.manage" />}>
                    <Route path="/admin/configuracion" element={<AdminSettingsPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="documents.view" />}>
                    <Route path="/admin/documentos" element={<AdminDocumentsPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="media.view" />}>
                    <Route path="/admin/medios" element={<AdminMediaPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="users.manage" />}>
                    <Route path="/admin/usuarios" element={<AdminUsersPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="roles.manage" />}>
                    <Route path="/admin/roles" element={<AdminRolesPage />} />
                </Route>
                <Route element={<ProtectedRoute requiredPermission="audit.view" />}>
                    <Route path="/admin/auditoria" element={<AdminAuditLogsPage />} />
                </Route>

                {/* Fallback 404 */}
                <Route
                    path="*"
                    element={
                        <PublicLayout>
                            <div className="max-w-3xl mx-auto py-20 px-4 text-center">
                                <SearchX size={56} className="mx-auto mb-6 text-pacho-navy/30" />
                                <h1 className="font-display text-3xl font-semibold text-pacho-navy mb-3">Página no encontrada</h1>
                                <p className="text-pacho-navy/60 mb-8">La URL que ingresaste no corresponde a ninguna sección del portal institucional.</p>
                                <a href="/" className="inline-block bg-pacho-green text-white px-6 py-3 rounded-md text-sm font-semibold hover:bg-pacho-green-dark transition-colors">
                                    Volver al inicio
                                </a>
                            </div>
                        </PublicLayout>
                    }
                />
            </Routes>
        </Suspense>
    );
};

export default AppRoutes;