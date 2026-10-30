import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ChangePasswordModal } from './ChangePasswordModal';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import {
    Home, Inbox, FileText, FolderOpen, Image, Users, KeyRound, ShieldAlert, ListTree, Tag, Bell, Images, Settings, Menu, X,
    type LucideIcon,
} from 'lucide-react';

const NAV_ITEMS: { path: string; icon: LucideIcon; label: string; perm?: string }[] = [
    { path: '/admin/dashboard', icon: Home, label: 'Dashboard' },
    { path: '/admin/pqrsd', icon: Inbox, label: 'PQRSD', perm: 'pqrsd.view' },
    { path: '/admin/paginas', icon: FileText, label: 'Páginas', perm: 'pages.view' },
    { path: '/admin/menus', icon: ListTree, label: 'Menús', perm: 'menus.manage' },
    { path: '/admin/categorias', icon: Tag, label: 'Categorías', perm: 'categories.manage' },
    { path: '/admin/notificaciones', icon: Bell, label: 'Notificaciones', perm: 'notifications.manage' },
    { path: '/admin/logos', icon: Images, label: 'Logos (pie de página)', perm: 'footer_logos.manage' },
    { path: '/admin/configuracion', icon: Settings, label: 'Configuración institucional', perm: 'settings.manage' },
    { path: '/admin/documentos', icon: FolderOpen, label: 'Documentos', perm: 'documents.view' },
    { path: '/admin/medios', icon: Image, label: 'Medios', perm: 'media.view' },
    { path: '/admin/usuarios', icon: Users, label: 'Usuarios', perm: 'users.manage' },
    { path: '/admin/roles', icon: KeyRound, label: 'Roles', perm: 'roles.manage' },
    { path: '/admin/auditoria', icon: ShieldAlert, label: 'Auditoría', perm: 'audit.view' },
];

/**
 * Barra lateral única del panel administrativo. Antes cada pantalla de admin
 * copiaba su propio listado de módulos y solo el Dashboard tenía la tarjeta
 * de sesión activa y el botón de cerrar sesión — al agregar un módulo nuevo
 * era fácil olvidar actualizar los otros 9 archivos (como pasó con permisos
 * desactualizados). Centralizarla aquí evita que eso se repita.
 */
export const AdminSidebar: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout, hasPermission } = useAuth();
    const { logoSrc } = useInstitutionalSettings();
    const visibleItems = NAV_ITEMS.filter(item => !item.perm || hasPermission(item.perm));
    const [showChangePassword, setShowChangePassword] = useState(false);
    // Menú móvil/tableta (off-canvas, < lg). Se guarda la ruta en la que se
    // abrió: si la ruta cambia (navegación, botón atrás) el menú queda cerrado
    // automáticamente, sin necesidad de sincronizar estado en un efecto.
    const [openedAt, setOpenedAt] = useState<string | null>(null);
    const mobileOpen = openedAt === location.pathname;
    const closeMobile = () => setOpenedAt(null);

    // Escape cierra el menú y se bloquea el scroll del fondo mientras está abierto.
    useEffect(() => {
        if (!mobileOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpenedAt(null);
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
        };
    }, [mobileOpen]);

    const handleLogout = async () => {
        await logout();
        navigate('/admin/login');
    };

    return (
        <>
            {/* Barra superior solo en móvil/tableta: identidad + botón de menú. */}
            <header className="lg:hidden sticky top-0 z-30 shrink-0 bg-pacho-navy text-white flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-md bg-white flex items-center justify-center p-1 shrink-0">
                        <img src={logoSrc} alt="" className="w-full h-full object-contain" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <p className="font-display font-semibold text-sm leading-tight truncate">Personería Municipal</p>
                        <p className="text-white/60 text-xs truncate">Panel Administrativo</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => (mobileOpen ? closeMobile() : setOpenedAt(location.pathname))}
                    aria-expanded={mobileOpen}
                    aria-controls="admin-sidebar"
                    aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
                    className="p-2 rounded-md hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                    {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
                </button>
            </header>

            {/* Fondo oscuro del menú off-canvas; un clic fuera lo cierra. */}
            {mobileOpen && (
                <div className="lg:hidden fixed inset-0 z-40 bg-black/50" onClick={closeMobile} aria-hidden="true" />
            )}

            <aside
                id="admin-sidebar"
                className={`w-64 bg-pacho-navy text-white flex flex-col shrink-0 h-screen fixed inset-y-0 left-0 z-50 transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 lg:transition-none ${mobileOpen ? 'translate-x-0' : '-translate-x-full invisible lg:visible'
                    }`}
            >
                <div className="p-6 border-b border-white/10 shrink-0">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-md bg-white flex items-center justify-center p-1 shrink-0">
                                <img src={logoSrc} alt="" className="w-full h-full object-contain" aria-hidden="true" />
                            </div>
                            <div>
                                <p className="font-display font-semibold text-sm leading-tight">Personería Municipal</p>
                                <p className="text-white/60 text-xs">Panel Administrativo</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={closeMobile}
                            aria-label="Cerrar menú"
                            className="lg:hidden p-1.5 rounded-md hover:bg-white/10 shrink-0"
                        >
                            <X size={18} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                <nav className="flex-1 p-4 overflow-y-auto">
                    {visibleItems.map(item => {
                        const Icon = item.icon;
                        const isActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                        return (
                            <button
                                key={item.path}
                                type="button"
                                onClick={() => { closeMobile(); navigate(item.path); }}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm mb-1 text-left transition-colors ${isActive ? 'bg-white/10 font-semibold' : 'hover:bg-white/10'
                                    }`}
                            >
                                <Icon size={17} aria-hidden="true" />{item.label}
                            </button>
                        );
                    })}
                </nav>

                {/* Pie fijo: la sesión activa y el cierre de sesión deben verse siempre,
          sin importar en qué módulo del panel esté el usuario. */}
                <div className="p-4 border-t border-white/10 shrink-0">
                    <div className="bg-white/5 rounded-md p-3 mb-3 border border-white/10">
                        <p className="text-xs text-white/50">Sesión activa</p>
                        <p className="font-semibold text-sm truncate">{user?.name}</p>
                        <p className="text-xs text-white/50 truncate">{user?.roles?.[0]}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => { closeMobile(); setShowChangePassword(true); }}
                        className="w-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors mb-2"
                    >
                        Cambiar mi contraseña
                    </button>
                    <button
                        id="btn-logout"
                        type="button"
                        onClick={handleLogout}
                        className="w-full bg-red-600/90 hover:bg-red-600 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors"
                    >
                        Cerrar sesión
                    </button>
                </div>

            </aside>

            {/* Fuera del <aside> para que el modal no quede atrapado en el
        transform del menú off-canvas en móvil. */}
            {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}
        </>
    );
};