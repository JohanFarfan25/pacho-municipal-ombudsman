import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { HeroStatCard } from '../../components/admin/dashboard/HeroStatCard';
import { DonutStatCard } from '../../components/admin/dashboard/DonutStatCard';
import { BarStatCard } from '../../components/admin/dashboard/BarStatCard';
import { AreaTrendCard } from '../../components/admin/dashboard/AreaTrendCard';
import { MiniRatioCard } from '../../components/admin/dashboard/MiniRatioCard';
import { StatTile } from '../../components/admin/dashboard/StatTile';
import {
    PQRSD_STATUS_META,
    PQRSD_TYPE_META,
    PAGE_STATUS_META,
    DOCUMENT_VALIDITY_META,
    SECTION_TYPE_META,
    buildDynamicMeta,
} from '../../components/admin/dashboard/meta';
import { PALETTE } from '../../utils/chartTheme';
import type { CountItem, TrendPoint } from '../../components/admin/dashboard/types';
import {
    Inbox,
    FileText,
    FolderOpen,
    Image,
    Users,
    ShieldAlert,
    ListTree,
    Tag,
    Bell,
    Images,
    type LucideIcon,
} from 'lucide-react';

interface DashboardStats {
    pqrsd?: { total: number; by_status: CountItem[]; by_type: CountItem[]; trend_30d: TrendPoint[] };
    pages?: { total: number; by_status: CountItem[] };
    sections?: { total: number; by_type: CountItem[] };
    menus?: { total_menus: number; total_items: number; top_level_items: number; sub_items: number; active_items: number; inactive_items: number };
    categories?: { total: number };
    documents?: { total: number; by_validity: CountItem[] };
    media?: { total: number };
    users?: { total: number; active: number; inactive: number; by_role: CountItem[] };
    roles?: { total: number; total_permissions: number; by_permission_count: CountItem[] };
    notifications?: { total: number; active: number; inactive: number };
    footer_logos?: { total: number; visible: number; hidden: number };
    audit?: { trend_14d: TrendPoint[]; total_last_30d: number };
}

const SectionHeading: React.FC<{ icon: LucideIcon; title: string }> = ({ icon: Icon, title }) => (
    <div className="flex items-center gap-2 mb-4 mt-2">
        <Icon size={16} className="text-pacho-navy/40" aria-hidden="true" />
        <h2 className="font-display text-base font-semibold text-pacho-navy">{title}</h2>
    </div>
);

const AdminDashboardPage: React.FC = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        apiClient
            .get('/admin/dashboard/stats')
            .then((res) => setStats(res.data.data ?? {}))
            .catch(() => setStats({}))
            .finally(() => setIsLoading(false));
    }, []);

    // Cada sección se pinta solo si tiene al menos un registro real que
    // graficar — nada de encabezados con gráficas vacías debajo. Los
    // componentes individuales (DonutStatCard, BarStatCard, etc.) aplican la
    // misma regla dentro de una sección con más de un dominio: si páginas
    // tiene datos pero secciones no, se ve solo la de páginas.
    const hasPqrsd = !!stats?.pqrsd && stats.pqrsd.total > 0;
    const hasPages = !!stats?.pages && stats.pages.total > 0;
    const hasSections = !!stats?.sections && stats.sections.total > 0;
    const hasContent = hasPages || hasSections;
    const hasMenus = !!stats?.menus && stats.menus.total_items > 0;
    const hasCategories = !!stats?.categories && stats.categories.total > 0;
    const hasNav = hasMenus || hasCategories;
    const hasDocuments = !!stats?.documents && stats.documents.total > 0;
    const hasMedia = !!stats?.media && stats.media.total > 0;
    const hasDocsMedia = hasDocuments || hasMedia;
    const hasUsers = !!stats?.users && stats.users.total > 0;
    const hasRoles = !!stats?.roles && stats.roles.total_permissions > 0;
    const hasUsersRoles = hasUsers || hasRoles;
    const hasNotifications = !!stats?.notifications && stats.notifications.total > 0;
    const hasFooterLogos = !!stats?.footer_logos && stats.footer_logos.total > 0;
    const hasNotifLogos = hasNotifications || hasFooterLogos;
    const hasAudit = !!stats?.audit && stats.audit.total_last_30d > 0;

    const hasAnyPermission = !!stats && Object.keys(stats).length > 0;
    const hasAnyData = hasPqrsd || hasContent || hasNav || hasDocsMedia || hasUsersRoles || hasNotifLogos || hasAudit;

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="mb-8">
                        <h1 className="font-display text-2xl font-semibold text-pacho-navy">Panel de Administración</h1>
                        <p className="text-pacho-navy/60 text-sm mt-1">
                            Bienvenido, <strong>{user?.name}</strong> · {new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                        </p>
                    </div>

                    {isLoading ? (
                        <div className="flex justify-center py-20">
                            <div className="animate-spin rounded-full h-10 w-10 border-4 border-pacho-green border-t-transparent"></div>
                        </div>
                    ) : (
                        <>
                            {/* PQRSD: la cifra que define la función misma de la entidad lleva el tratamiento más grande del panel */}
                            {hasPqrsd && stats?.pqrsd && (
                                <section className="mb-10">
                                    <SectionHeading icon={Inbox} title="PQRSD" />
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
                                        <div className="lg:col-span-2">
                                            <HeroStatCard
                                                label="Radicados totales"
                                                total={stats.pqrsd.total}
                                                trend={stats.pqrsd.trend_30d}
                                                trendDays={30}
                                                color={PALETTE.blue}
                                            />
                                        </div>
                                        <DonutStatCard
                                            title="Por estado"
                                            items={stats.pqrsd.by_status}
                                            meta={PQRSD_STATUS_META}
                                        />
                                    </div>
                                    <BarStatCard
                                        title="Por tipo de trámite"
                                        items={stats.pqrsd.by_type}
                                        meta={PQRSD_TYPE_META}
                                    />
                                </section>
                            )}

                            {/* Contenido: páginas y secciones */}
                            {hasContent && (
                                <section className="mb-10">
                                    <SectionHeading icon={FileText} title="Contenido del portal" />
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                        {hasPages && stats?.pages && (
                                            <DonutStatCard
                                                title="Páginas por estado"
                                                subtitle={`${stats.pages.total} en total`}
                                                items={stats.pages.by_status}
                                                meta={PAGE_STATUS_META}
                                            />
                                        )}
                                        {hasSections && stats?.sections && (
                                            <BarStatCard
                                                title="Secciones por tipo"
                                                subtitle={`${stats.sections.total} en total`}
                                                items={stats.sections.by_type}
                                                meta={SECTION_TYPE_META}
                                            />
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* Navegación: menús, submenús y categorías */}
                            {hasNav && (
                                <section className="mb-10">
                                    <SectionHeading icon={ListTree} title="Navegación y catálogos" />
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                        {hasMenus && stats?.menus && (
                                            <>
                                                <StatTile title="Menús configurados" value={stats.menus.total_menus} icon={ListTree} />
                                                <MiniRatioCard
                                                    icon={ListTree}
                                                    label="Ítems de menú activos"
                                                    numerator={stats.menus.active_items}
                                                    denominator={stats.menus.total_items}
                                                    numeratorLabel="activos"
                                                    color={PALETTE.green}
                                                />
                                            </>
                                        )}
                                        {hasCategories && stats?.categories && (
                                            <StatTile title="Categorías" value={stats.categories.total} icon={Tag} />
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* Documentos y medios */}
                            {hasDocsMedia && (
                                <section className="mb-10">
                                    <SectionHeading icon={FolderOpen} title="Documentos y medios" />
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                        {hasDocuments && stats?.documents && (
                                            <DonutStatCard
                                                title="Documentos por vigencia"
                                                subtitle={`${stats.documents.total} en total`}
                                                items={stats.documents.by_validity}
                                                meta={DOCUMENT_VALIDITY_META}
                                            />
                                        )}
                                        {hasMedia && stats?.media && (
                                            <StatTile title="Archivos multimedia" value={stats.media.total} icon={Image} subtitle="Imágenes y documentos gráficos" />
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* Usuarios y roles */}
                            {hasUsersRoles && (
                                <section className="mb-10">
                                    <SectionHeading icon={Users} title="Funcionarios y roles" />
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
                                        {hasUsers && stats?.users && (
                                            <BarStatCard
                                                title="Funcionarios por rol"
                                                subtitle={`${stats.users.total} en total`}
                                                items={stats.users.by_role}
                                                meta={buildDynamicMeta(stats.users.by_role)}
                                            />
                                        )}
                                        {hasRoles && stats?.roles && (
                                            <BarStatCard
                                                title="Permisos por rol"
                                                subtitle={`${stats.roles.total_permissions} permisos definidos`}
                                                items={stats.roles.by_permission_count}
                                                meta={buildDynamicMeta(stats.roles.by_permission_count)}
                                            />
                                        )}
                                    </div>
                                    {hasUsers && stats?.users && (
                                        <div className="max-w-sm">
                                            <MiniRatioCard
                                                icon={Users}
                                                label="Funcionarios activos"
                                                numerator={stats.users.active}
                                                denominator={stats.users.total}
                                                numeratorLabel="activos"
                                                color={PALETTE.green}
                                            />
                                        </div>
                                    )}
                                </section>
                            )}

                            {/* Notificaciones y logos del pie de página */}
                            {hasNotifLogos && (
                                <section className="mb-10">
                                    <SectionHeading icon={Bell} title="Notificaciones y logos" />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                        {hasNotifications && stats?.notifications && (
                                            <MiniRatioCard
                                                icon={Bell}
                                                label="Notificaciones encendidas"
                                                numerator={stats.notifications.active}
                                                denominator={stats.notifications.total}
                                                numeratorLabel="encendidas"
                                                color={PALETTE.blue}
                                            />
                                        )}
                                        {hasFooterLogos && stats?.footer_logos && (
                                            <MiniRatioCard
                                                icon={Images}
                                                label="Logos visibles en el portal"
                                                numerator={stats.footer_logos.visible}
                                                denominator={stats.footer_logos.total}
                                                numeratorLabel="visibles"
                                                color={PALETTE.green}
                                            />
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* Auditoría */}
                            {hasAudit && stats?.audit && (
                                <section className="mb-10">
                                    <SectionHeading icon={ShieldAlert} title="Actividad del sistema" />
                                    <AreaTrendCard
                                        title="Eventos de auditoría — últimos 14 días"
                                        subtitle={`${stats.audit.total_last_30d} eventos en los últimos 30 días`}
                                        trend={stats.audit.trend_14d}
                                        color={PALETTE.navy}
                                    />
                                </section>
                            )}

                            {!hasAnyPermission && (
                                <div className="bg-white rounded-lg border border-pacho-navy/10 p-8 text-center text-pacho-navy/50 text-sm mb-10">
                                    Tu rol no tiene permisos asignados para ver estadísticas todavía.
                                </div>
                            )}

                            {hasAnyPermission && !hasAnyData && (
                                <div className="bg-white rounded-lg border border-pacho-navy/10 p-8 text-center text-pacho-navy/50 text-sm">
                                    Aún no hay actividad registrada en el sistema. Las gráficas aparecerán aquí a medida que se creen páginas, PQRSD, documentos y demás registros.
                                </div>
                            )}
                        </>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminDashboardPage;