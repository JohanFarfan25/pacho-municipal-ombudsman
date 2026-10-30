import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { Pagination } from '../../components/common/Pagination';
import { useConfirm } from '../../context/ConfirmContext';
import { Bell, Plus, Pencil, Info, AlertTriangle, XCircle, ImagePlus, X } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

type NotificationType = 'info' | 'alert' | 'error';
type NotificationSize = 'small' | 'medium' | 'large';

interface SiteNotification {
    id: number;
    title: string | null;
    message: string;
    type: NotificationType;
    size: NotificationSize;
    image_url: string | null;
    target_path: string | null;
    starts_at: string | null;
    ends_at: string | null;
    is_active: boolean;
    created_at: string;
}

interface PageOption {
    id: number;
    title: string;
    slug: string;
}

const TYPE_META: Record<NotificationType, { label: string; icon: typeof Info; classes: string }> = {
    info: { label: 'Info', icon: Info, classes: 'bg-pacho-blue/10 text-pacho-blue border-pacho-blue' },
    alert: { label: 'Alerta', icon: AlertTriangle, classes: 'bg-amber-50 text-amber-600 border-amber-500' },
    error: { label: 'Error', icon: XCircle, classes: 'bg-red-50 text-red-600 border-red-500' },
};

const SIZE_LABELS: Record<NotificationSize, string> = {
    small: 'Pequeño',
    medium: 'Mediano',
    large: 'Grande',
};

// Rutas especiales del portal que no corresponden a un registro de Page
// (ver InstitutionalPage.tsx vs. AppRoutes.tsx), más las páginas reales.
const STATIC_ROUTES = [
    { label: 'Inicio', path: '/' },
    { label: 'PQRSD — Radicar', path: '/pqrsd' },
    { label: 'PQRSD — Consultar', path: '/pqrsd/consulta' },
    { label: 'Transparencia', path: '/transparencia' },
    { label: 'Normatividad', path: '/normatividad' },
    { label: 'Datos abiertos', path: '/datos-abiertos' },
];

// Límite de longitud de image_url / target_path en el backend.
const MAX_URL_LENGTH = 255;

const toDateInput = (value: string | null) => (value ? value.slice(0, 10) : '');

const emptyForm = {
    title: '',
    message: '',
    type: 'info' as NotificationType,
    size: 'medium' as NotificationSize,
    image_url: '',
    target_path: '',
    starts_at: '',
    ends_at: '',
    is_active: true,
};

const AdminNotificationsPage: React.FC = () => {
    const confirm = useConfirm();
    const [notifications, setNotifications] = useState<SiteNotification[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState<PageOption[]>([]);
    // El listado de páginas exige pages.view; sin él solo se ofrecen las rutas fijas.
    const [pagesUnavailable, setPagesUnavailable] = useState(false);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [formData, setFormData] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [imageError, setImageError] = useState('');

    const fetchNotifications = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/notifications', { params: { per_page: 20, page } });
            setNotifications(res.data.data ?? []);
            setMeta({
                total: typeof res.data.total === 'number' ? res.data.total : (res.data.data ?? []).length,
                current_page: res.data.current_page ?? 1,
                last_page: res.data.last_page ?? 1,
            });
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [page]);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchNotifications(); }, [fetchNotifications]);
    useEffect(() => {
        apiClient.get('/admin/pages', { params: { per_page: 100 } })
            .then(res => setPages(res.data.data ?? []))
            .catch(() => setPagesUnavailable(true));
    }, []);

    const openCreateForm = () => {
        setEditingId(null);
        setFormData(emptyForm);
        setImageError('');
        setShowForm(true);
    };

    const openEditForm = (n: SiteNotification) => {
        setEditingId(n.id);
        setFormData({
            title: n.title ?? '',
            message: n.message,
            type: n.type,
            size: n.size,
            image_url: n.image_url ?? '',
            target_path: n.target_path ?? '',
            starts_at: toDateInput(n.starts_at),
            ends_at: toDateInput(n.ends_at),
            is_active: n.is_active,
        });
        setImageError('');
        setShowForm(true);
    };

    const handleImageUpload = async (file: File) => {
        setIsUploadingImage(true);
        setImageError('');
        try {
            const form = new FormData();
            form.append('file', file);
            form.append('alt_text', formData.title || 'Imagen de notificación');
            const res = await apiClient.post('/admin/media', form, { headers: { 'Content-Type': 'multipart/form-data' } });
            const url: string = res.data.data.url ?? '';
            if (url.length > MAX_URL_LENGTH) {
                setImageError(`La URL de la imagen supera los ${MAX_URL_LENGTH} caracteres permitidos.`);
                return;
            }
            setFormData(f => ({ ...f, image_url: url }));
        } catch (caught) {
            const err = caught as ApiError;
            setImageError(err.response?.data?.message ?? 'No se pudo subir la imagen.');
        } finally {
            setIsUploadingImage(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (formData.image_url.length > MAX_URL_LENGTH || formData.target_path.length > MAX_URL_LENGTH) {
            alert(`La URL de la imagen y la ruta de destino no pueden superar ${MAX_URL_LENGTH} caracteres.`);
            return;
        }
        setIsSaving(true);
        try {
            const payload = {
                title: formData.title || null,
                message: formData.message,
                type: formData.type,
                size: formData.size,
                image_url: formData.image_url || null,
                target_path: formData.target_path || null,
                starts_at: formData.starts_at || null,
                ends_at: formData.ends_at || null,
                is_active: formData.is_active,
            };
            if (editingId) {
                await apiClient.put(`/admin/notifications/${editingId}`, payload);
            } else {
                await apiClient.post('/admin/notifications', payload);
            }
            setShowForm(false);
            setEditingId(null);
            setFormData(emptyForm);
            fetchNotifications();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'Error al guardar la notificación.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleActive = async (n: SiteNotification) => {
        try {
            await apiClient.put(`/admin/notifications/${n.id}`, { is_active: !n.is_active });
            fetchNotifications();
        } catch {
            alert('No se pudo cambiar el estado de la notificación.');
        }
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Eliminar notificación',
            message: '¿Eliminar esta notificación?',
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/notifications/${id}`);
            fetchNotifications();
        } catch {
            alert('No se pudo eliminar la notificación.');
        }
    };

    const targetLabel = (path: string | null) => {
        if (!path) return 'Todo el sitio';
        const staticMatch = STATIC_ROUTES.find(r => r.path === path);
        if (staticMatch) return staticMatch.label;
        const page = pages.find(p => `/${p.slug}` === path);
        return page ? page.title : path;
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Notificaciones del Portal</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Total: <strong>{meta.total}</strong> notificaciones</p>
                        </div>
                        <button
                            onClick={openCreateForm}
                            className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                        >
                            <Plus size={16} /> Nueva Notificación
                        </button>
                    </div>

                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <Bell size={40} className="mx-auto mb-3" />
                                <p>No hay notificaciones configuradas aún.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-sm">
                                    <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                        <tr>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Notificación</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Tipo</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Tamaño</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Vigencia</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Página</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Estado</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pacho-navy/10">
                                        {notifications.map(n => {
                                            const meta = TYPE_META[n.type];
                                            const Icon = meta.icon;
                                            return (
                                                <tr key={n.id} className="hover:bg-paper-alt">
                                                    <td className="py-3 px-4 max-w-xs">
                                                        <p className="font-medium text-pacho-navy truncate">{n.title || '(sin título)'}</p>
                                                        <p className="text-xs text-pacho-navy/50 truncate">{n.message}</p>
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${meta.classes}`}>
                                                            <Icon size={12} /> {meta.label}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-pacho-navy/70">{SIZE_LABELS[n.size]}</td>
                                                    <td className="py-3 px-4 text-pacho-navy/70 text-xs">
                                                        {n.starts_at || n.ends_at
                                                            ? `${toDateInput(n.starts_at) || '—'} a ${toDateInput(n.ends_at) || '—'}`
                                                            : 'Sin límite'}
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-pacho-blue/10 text-pacho-blue">
                                                            {targetLabel(n.target_path)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <button
                                                            onClick={() => handleToggleActive(n)}
                                                            className={`relative w-10 h-5 rounded-full transition-colors ${n.is_active ? 'bg-pacho-green' : 'bg-gray-300'}`}
                                                            title={n.is_active ? 'Encendida — clic para apagar' : 'Apagada — clic para encender'}
                                                        >
                                                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${n.is_active ? 'translate-x-5' : ''}`} />
                                                        </button>
                                                    </td>
                                                    <td className="py-3 px-4 flex gap-3">
                                                        <button onClick={() => openEditForm(n)} className="text-pacho-navy/60 hover:text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1">
                                                            <Pencil size={12} /> Editar
                                                        </button>
                                                        <button onClick={() => handleDelete(n.id)} className="text-red-500 hover:underline text-xs font-medium">Eliminar</button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <Pagination
                        className="mt-4"
                        currentPage={meta.current_page}
                        lastPage={meta.last_page}
                        total={meta.total}
                        onPageChange={setPage}
                        label="Paginación de notificaciones"
                    />

                    {showForm && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
                                <div className="p-6 border-b border-pacho-navy/10">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                        {editingId ? 'Editar Notificación' : 'Nueva Notificación'}
                                    </h2>
                                </div>
                                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Título (opcional)</label>
                                        <input type="text" value={formData.title} onChange={e => setFormData(f => ({ ...f, title: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Mensaje *</label>
                                        <textarea required rows={3} value={formData.message} onChange={e => setFormData(f => ({ ...f, message: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-2">Tipo</label>
                                        <div className="grid grid-cols-3 gap-2">
                                            {(Object.entries(TYPE_META) as [NotificationType, typeof TYPE_META['info']][]).map(([value, m]) => {
                                                const Icon = m.icon;
                                                const active = formData.type === value;
                                                return (
                                                    <button
                                                        key={value}
                                                        type="button"
                                                        onClick={() => setFormData(f => ({ ...f, type: value }))}
                                                        className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold border transition-colors ${active ? m.classes : 'border-pacho-navy/15 text-pacho-navy/40 hover:border-pacho-navy/30'
                                                            }`}
                                                    >
                                                        <Icon size={14} /> {m.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Tamaño del modal</label>
                                        <select value={formData.size} onChange={e => setFormData(f => ({ ...f, size: e.target.value as NotificationSize }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green">
                                            {(Object.entries(SIZE_LABELS) as [NotificationSize, string][]).map(([value, label]) => (
                                                <option key={value} value={value}>{label}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Imagen (opcional)</label>
                                        {formData.image_url ? (
                                            <div className="flex items-center gap-3">
                                                <img src={formData.image_url} alt="" className="w-20 h-20 object-cover rounded-md border border-pacho-navy/10" />
                                                <button type="button" onClick={() => setFormData(f => ({ ...f, image_url: '' }))} className="text-xs text-red-500 hover:underline flex items-center gap-1">
                                                    <X size={13} /> Quitar imagen
                                                </button>
                                            </div>
                                        ) : (
                                            <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${isUploadingImage ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed' : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                                                }`}>
                                                <ImagePlus size={15} />
                                                {isUploadingImage ? 'Subiendo imagen…' : 'Subir imagen (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                                                <input
                                                    type="file"
                                                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                                    disabled={isUploadingImage}
                                                    onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); }}
                                                    className="hidden"
                                                />
                                            </label>
                                        )}
                                        {imageError && <p className="text-xs text-red-600 mt-1">{imageError}</p>}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Activa desde</label>
                                            <input type="date" value={formData.starts_at} onChange={e => setFormData(f => ({ ...f, starts_at: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Activa hasta</label>
                                            <input type="date" value={formData.ends_at} onChange={e => setFormData(f => ({ ...f, ends_at: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                        </div>
                                    </div>
                                    <p className="text-xs text-pacho-navy/40">Deja las fechas vacías para que no tenga límite de inicio o fin.</p>

                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Página donde debe aparecer</label>
                                        <select
                                            value={formData.target_path}
                                            onChange={e => setFormData(f => ({ ...f, target_path: e.target.value }))}
                                            className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                        >
                                            <option value="">Todo el sitio</option>
                                            {STATIC_ROUTES.map(r => (
                                                <option key={r.path} value={r.path}>{r.label}</option>
                                            ))}
                                            {pages.filter(p => p.slug.length < MAX_URL_LENGTH).map(p => (
                                                <option key={p.id} value={`/${p.slug}`}>{p.title}</option>
                                            ))}
                                        </select>
                                        {pagesUnavailable && (
                                            <p className="text-xs text-pacho-navy/50 mt-1">Para elegir páginas del CMS se requiere permiso de consulta de páginas; solo se muestran las rutas fijas.</p>
                                        )}
                                    </div>

                                    <label className="flex items-center gap-2 text-sm text-pacho-navy/70">
                                        <input
                                            type="checkbox"
                                            checked={formData.is_active}
                                            onChange={e => setFormData(f => ({ ...f, is_active: e.target.checked }))}
                                        />
                                        Notificación encendida (visible en el portal público)
                                    </label>

                                    <div className="flex gap-3 justify-end pt-2">
                                        <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button
                                            type="submit"
                                            disabled={isSaving}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                                        >
                                            {isSaving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear notificación'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminNotificationsPage;