import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { ChevronLeft, ChevronRight, X, ShieldAlert } from 'lucide-react';

interface AuditLog {
    id: number;
    user_id: number | null;
    user: { id: number; name: string; email: string } | null;
    action: string;
    model_type: string | null;
    model_id: number | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: string;
}

interface UserOption {
    id: number;
    name: string;
}

// Acciones registradas por AuditService en todo el backend (ver app/Services/AuditService.php
// y las llamadas AuditService::log en cada controlador). No existe un catálogo en BD porque
// el campo `action` es de texto libre, así que el filtro se agrupa aquí por módulo.
const ACTION_GROUPS: { label: string; actions: { value: string; label: string }[] }[] = [
    {
        label: 'Autenticación',
        actions: [
            { value: 'auth.login_success', label: 'Inicio de sesión exitoso' },
            { value: 'auth.login_failed', label: 'Inicio de sesión fallido' },
            { value: 'auth.logout', label: 'Cierre de sesión' },
        ],
    },
    {
        label: 'Usuarios',
        actions: [
            { value: 'user.created', label: 'Usuario creado' },
            { value: 'user.updated', label: 'Usuario actualizado' },
            { value: 'user.deleted', label: 'Usuario eliminado' },
            { value: 'user.password_changed', label: 'Contraseña cambiada' },
        ],
    },
    {
        label: 'Roles',
        actions: [
            { value: 'role.created', label: 'Rol creado' },
            { value: 'role.updated', label: 'Rol actualizado' },
            { value: 'role.deleted', label: 'Rol eliminado' },
        ],
    },
    {
        label: 'Páginas y secciones',
        actions: [
            { value: 'page.created', label: 'Página creada' },
            { value: 'page.updated', label: 'Página actualizada' },
            { value: 'page.status_changed', label: 'Estado de página cambiado' },
            { value: 'page.deleted', label: 'Página eliminada' },
            { value: 'section.created', label: 'Sección creada' },
            { value: 'section.updated', label: 'Sección actualizada' },
            { value: 'section.deleted', label: 'Sección eliminada' },
            { value: 'sections.reordered', label: 'Secciones reordenadas' },
            { value: 'section_content.created', label: 'Contenido de sección creado' },
            { value: 'section_content.updated', label: 'Contenido de sección actualizado' },
            { value: 'section_content.deleted', label: 'Contenido de sección eliminado' },
        ],
    },
    {
        label: 'Documentos y medios',
        actions: [
            { value: 'document.uploaded', label: 'Documento subido' },
            { value: 'document.updated', label: 'Documento actualizado' },
            { value: 'document.deleted', label: 'Documento eliminado' },
            { value: 'media.uploaded', label: 'Imagen subida' },
            { value: 'media.updated', label: 'Imagen actualizada' },
            { value: 'media.deleted', label: 'Imagen eliminada' },
        ],
    },
    {
        label: 'Menús',
        actions: [
            { value: 'menu.created', label: 'Menú creado' },
            { value: 'menu.updated', label: 'Menú actualizado' },
            { value: 'menu.deleted', label: 'Menú eliminado' },
            { value: 'menu_item.created', label: 'Ítem de menú creado' },
            { value: 'menu_item.updated', label: 'Ítem de menú actualizado' },
            { value: 'menu_item.deleted', label: 'Ítem de menú eliminado' },
            { value: 'menu_items.reordered', label: 'Ítems de menú reordenados' },
        ],
    },
    {
        label: 'Categorías',
        actions: [
            { value: 'category.created', label: 'Categoría creada' },
            { value: 'category.updated', label: 'Categoría actualizada' },
            { value: 'category.deleted', label: 'Categoría eliminada' },
        ],
    },
    {
        label: 'Notificaciones',
        actions: [
            { value: 'notification.created', label: 'Notificación creada' },
            { value: 'notification.updated', label: 'Notificación actualizada' },
            { value: 'notification.deleted', label: 'Notificación eliminada' },
        ],
    },
    {
        label: 'Logos institucionales',
        actions: [
            { value: 'footer_logo.created', label: 'Logo institucional creado' },
            { value: 'footer_logo.updated', label: 'Logo institucional actualizado' },
            { value: 'footer_logo.deleted', label: 'Logo institucional eliminado' },
            { value: 'footer_logos.reordered', label: 'Logos institucionales reordenados' },
        ],
    },
    {
        label: 'PQRSD',
        actions: [
            { value: 'pqrsd.status_updated', label: 'Estado de PQRSD actualizado' },
            { value: 'pqrsd.attachment_downloaded', label: 'Adjunto de PQRSD descargado' },
            { value: 'pqrsd.deleted', label: 'PQRSD eliminado' },
        ],
    },
];

const ACTION_LABELS: Record<string, string> = Object.fromEntries(
    ACTION_GROUPS.flatMap(g => g.actions.map(a => [a.value, a.label]))
);

const getActionColor = (action: string): string => {
    if (action.includes('failed') || action.includes('deleted')) return 'bg-red-100 text-red-700';
    if (action.includes('created') || action.includes('uploaded') || action.includes('success')) return 'bg-green-100 text-green-700';
    if (action.includes('logout')) return 'bg-gray-100 text-gray-600';
    return 'bg-blue-100 text-blue-700';
};

const getDefaultDateRange = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);

    const toISO = (d: Date) => {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    };

    return { from: toISO(firstDay), to: toISO(today), today: toISO(today) };
};

const AdminAuditLogsPage: React.FC = () => {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
    const [page, setPage] = useState(1);

    const [users, setUsers] = useState<UserOption[]>([]);
    // GET /admin/users exige users.manage: sin él se oculta el filtro por usuario.
    const [usersUnavailable, setUsersUnavailable] = useState(false);
    const [userFilter, setUserFilter] = useState('');
    const [actionFilter, setActionFilter] = useState('');
    const defaultRange = getDefaultDateRange();
    const { today } = defaultRange;
    const [dateFrom, setDateFrom] = useState(defaultRange.from);
    const [dateTo, setDateTo] = useState(defaultRange.to);

    const hasActiveFilters = Boolean(userFilter || actionFilter || dateFrom || dateTo);

    useEffect(() => {
        apiClient.get('/admin/users')
            .then(res => setUsers(res.data.data ?? []))
            .catch(() => { setUsers([]); setUsersUnavailable(true); });
    }, []);

    const fetchLogs = useCallback(async (p: number) => {
        setIsLoading(true);
        try {
            const params: Record<string, string | number> = { page: p, per_page: 10 };
            if (userFilter) params.user_id = userFilter;
            if (actionFilter) params.action = actionFilter;
            if (dateFrom) params.date_from = dateFrom;
            if (dateTo) params.date_to = dateTo;

            const res = await apiClient.get('/admin/audit-logs', { params });
            setLogs(res.data.data ?? []);
            setMeta({
                total: res.data.total ?? 0,
                current_page: res.data.current_page ?? 1,
                last_page: res.data.last_page ?? 1,
            });
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [userFilter, actionFilter, dateFrom, dateTo]);

    // Cualquier cambio de filtro vuelve a la página 1 (ajuste durante el render,
    // así la consulta sale una sola vez y ya con la página correcta)
    const filterKey = `${userFilter}|${actionFilter}|${dateFrom}|${dateTo}`;
    const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
    if (prevFilterKey !== filterKey) {
        setPrevFilterKey(filterKey);
        setPage(1);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchLogs(page); }, [fetchLogs, page]);

    const clearFilters = () => {
        setUserFilter('');
        setActionFilter('');
        const { from, to } = getDefaultDateRange();
        setDateFrom(from);
        setDateTo(to);
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="mb-6">
                        <h1 className="font-display text-2xl font-semibold text-pacho-navy">Trazabilidad y Auditoría del Sistema</h1>
                        <p className="text-sm text-pacho-navy/60 mt-1">Registro inmutable de eventos de seguridad · Res. 1519 de 2020 Anexo 3 · Total: <strong>{meta.total}</strong> registros</p>
                    </div>

                    {/* Filtros */}
                    <div className="bg-white border border-pacho-navy/10 rounded-lg p-4 mb-6 flex flex-wrap items-end gap-4">
                        <div>
                            <label htmlFor="filter-date-from" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Desde</label>
                            <input
                                id="filter-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={e => setDateFrom(e.target.value)}
                                max={dateTo || undefined}
                                className="px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                            />
                        </div>
                        <div>
                            <label htmlFor="filter-date-to" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Hasta</label>
                            <input
                                id="filter-date-to"
                                type="date"
                                value={dateTo}
                                onChange={e => setDateTo(e.target.value)}
                                min={dateFrom || undefined}
                                max={today}
                                className="px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                            />
                        </div>
                        {!usersUnavailable && (
                            <div className="min-w-48">
                                <label htmlFor="filter-user" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Usuario</label>
                                <select
                                    id="filter-user"
                                    value={userFilter}
                                    onChange={e => setUserFilter(e.target.value)}
                                    className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                >
                                    <option value="">Todos los usuarios</option>
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="min-w-56">
                            <label htmlFor="filter-action" className="block text-xs font-semibold text-pacho-navy/70 mb-1">Acción</label>
                            <select
                                id="filter-action"
                                value={actionFilter}
                                onChange={e => setActionFilter(e.target.value)}
                                className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                            >
                                <option value="">Todas las acciones</option>
                                {ACTION_GROUPS.map(group => (
                                    <optgroup key={group.label} label={group.label}>
                                        {group.actions.map(a => (
                                            <option key={a.value} value={a.value}>{a.label}</option>
                                        ))}
                                    </optgroup>
                                ))}
                            </select>
                        </div>
                        {hasActiveFilters && (
                            <button
                                onClick={clearFilters}
                                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt transition-colors"
                            >
                                <X size={14} /> Limpiar filtros
                            </button>
                        )}
                    </div>

                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : logs.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <ShieldAlert size={40} className="mx-auto mb-3" />
                                <p>{hasActiveFilters ? 'Sin registros que coincidan con los filtros aplicados.' : 'Sin registros de auditoría aún.'}</p>
                            </div>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[640px] text-sm">
                                        <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                            <tr>
                                                <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Fecha y Hora</th>
                                                <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Usuario</th>
                                                <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acción</th>
                                                <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Recurso</th>
                                                <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">IP</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-pacho-navy/10">
                                            {logs.map(log => (
                                                <tr key={log.id} className="hover:bg-paper-alt">
                                                    <td className="py-3 px-4 text-xs text-pacho-navy/50 whitespace-nowrap">
                                                        {new Date(log.created_at).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'medium' })}
                                                    </td>
                                                    <td className="py-3 px-4 text-pacho-navy/80">{log.user?.name ?? <span className="text-pacho-navy/40 italic">Sistema</span>}</td>
                                                    <td className="py-3 px-4">
                                                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${getActionColor(log.action)}`}>
                                                            {ACTION_LABELS[log.action] ?? log.action}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-xs text-pacho-navy/50">
                                                        {log.model_type ? `${log.model_type.split('\\').pop()} #${log.model_id}` : '—'}
                                                    </td>
                                                    <td className="py-3 px-4 font-mono text-xs text-pacho-navy/40">{log.ip_address ?? '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination */}
                                <div className="flex items-center justify-between px-4 py-3 border-t border-pacho-navy/10">
                                    <p className="text-xs text-pacho-navy/50">
                                        Página {meta.current_page} de {meta.last_page} · {meta.total} registros
                                    </p>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setPage(p => Math.max(1, p - 1))}
                                            disabled={page === 1}
                                            className="px-3 py-1.5 text-xs border border-pacho-navy/20 rounded-md disabled:opacity-40 hover:bg-paper-alt transition-colors flex items-center gap-1"
                                        >
                                            <ChevronLeft size={14} /> Anterior
                                        </button>
                                        <button
                                            onClick={() => setPage(p => Math.min(meta.last_page, p + 1))}
                                            disabled={page === meta.last_page}
                                            className="px-3 py-1.5 text-xs border border-pacho-navy/20 rounded-md disabled:opacity-40 hover:bg-paper-alt transition-colors flex items-center gap-1"
                                        >
                                            Siguiente <ChevronRight size={14} />
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminAuditLogsPage;