import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
    /** Requisito por nombre de rol. Evitar para nuevas rutas: un rol se puede
     * renombrar desde /admin/roles y este chequeo dejaría de coincidir.
     * Se mantiene por compatibilidad donde no aplica un permiso puntual. */
    requiredRole?: string;
    /** Requisito por permiso real (el mismo string que exige el middleware
     * `permission:` de la ruta equivalente en el backend). Es la autoridad
     * de UX; el backend sigue siendo la autoridad final en cada request. */
    requiredPermission?: string;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ requiredRole, requiredPermission }) => {
    const { isAuthenticated, isLoading, hasRole, hasPermission } = useAuth();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-paper">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-pacho-green border-t-transparent mb-4"></div>
                    <p className="text-pacho-navy/60 font-medium">Verificando sesión…</p>
                </div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/admin/login" replace />;
    }

    if (requiredRole && !hasRole(requiredRole)) {
        return <Navigate to="/admin/dashboard" replace />;
    }

    if (requiredPermission && !hasPermission(requiredPermission)) {
        return <Navigate to="/admin/dashboard" replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;