import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useConfirm } from '../../context/ConfirmContext';
import { Images, Plus, Pencil, Trash2, X, ImagePlus, ChevronUp, ChevronDown, Eye, EyeOff } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface FooterLogoItem {
    id: number;
    title: string;
    link_url: string;
    image_url: string;
    media_id: number | null;
    order: number;
    is_visible: boolean;
}

const emptyForm = {
    title: '',
    link_url: '',
    image_url: '',
    media_id: undefined as number | undefined,
};

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';

/**
 * Módulo global de logos/iconos enlazados: se configura una sola vez aquí y
 * se pinta siempre antes del Footer en todo el portal público (ver
 * FooterLogosModule.tsx), en lugar de tener que repetirlo en cada página.
 */
const AdminFooterLogosPage: React.FC = () => {
    const confirm = useConfirm();
    const [logos, setLogos] = useState<FooterLogoItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [formData, setFormData] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState('');

    const fetchLogos = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/footer-logos');
            setLogos(res.data.data ?? []);
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchLogos(); }, [fetchLogos]);

    const openCreateForm = () => {
        setEditingId(null);
        setFormData(emptyForm);
        setUploadError('');
        setShowForm(true);
    };

    const openEditForm = (logo: FooterLogoItem) => {
        setEditingId(logo.id);
        setFormData({
            title: logo.title,
            link_url: logo.link_url,
            image_url: logo.image_url,
            media_id: logo.media_id ?? undefined,
        });
        setUploadError('');
        setShowForm(true);
    };

    const handleImageUpload = async (file: File) => {
        if (!formData.title) {
            setUploadError('Escribe primero el nombre de la entidad o enlace.');
            return;
        }
        setIsUploading(true);
        setUploadError('');
        try {
            const form = new FormData();
            form.append('file', file);
            form.append('alt_text', formData.title);
            const res = await apiClient.post('/admin/media', form, { headers: { 'Content-Type': 'multipart/form-data' } });
            const media = res.data.data;
            if ((media.url ?? '').length > 255) {
                setUploadError('La URL del logo supera los 255 caracteres permitidos.');
                return;
            }
            setFormData(f => ({ ...f, image_url: media.url, media_id: media.id }));
        } catch (caught) {
            const err = caught as ApiError;
            setUploadError(err.response?.data?.message ?? 'No se pudo subir el logo.');
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const payload = {
                title: formData.title,
                link_url: formData.link_url,
                image_url: formData.image_url,
                media_id: formData.media_id ?? null,
            };
            if (editingId) {
                await apiClient.put(`/admin/footer-logos/${editingId}`, payload);
            } else {
                await apiClient.post('/admin/footer-logos', payload);
            }
            setShowForm(false);
            setEditingId(null);
            setFormData(emptyForm);
            await fetchLogos();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'No se pudo guardar el logo.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleVisible = async (logo: FooterLogoItem) => {
        try {
            await apiClient.put(`/admin/footer-logos/${logo.id}`, { is_visible: !logo.is_visible });
            await fetchLogos();
        } catch {
            alert('No se pudo cambiar la visibilidad del logo.');
        }
    };

    const handleDelete = async (logo: FooterLogoItem) => {
        const ok = await confirm({
            title: 'Eliminar logo',
            message: `¿Eliminar "${logo.title}"?`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/footer-logos/${logo.id}`);
            await fetchLogos();
        } catch {
            alert('No se pudo eliminar el logo.');
        }
    };

    const handleMove = async (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= logos.length) return;
        const a = logos[index];
        const b = logos[target];
        try {
            await apiClient.post('/admin/footer-logos/reorder', {
                logos: [{ id: a.id, order: b.order }, { id: b.id, order: a.order }],
            });
            await fetchLogos();
        } catch {
            alert('No se pudo reordenar el logo.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Logos (pie de página)</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">
                                Se configuran una sola vez aquí y se muestran siempre antes del pie de página en todas las páginas del portal, mientras haya al menos un logo visible.
                            </p>
                        </div>
                        <button
                            onClick={openCreateForm}
                            className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2 shrink-0"
                        >
                            <Plus size={16} /> Agregar logo
                        </button>
                    </div>

                    <div className="bg-white rounded-lg border border-pacho-navy/10 mt-6 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : logos.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <Images size={40} className="mx-auto mb-3" />
                                <p>No hay logos configurados aún. El módulo no se mostrará en el portal hasta que agregues al menos uno.</p>
                            </div>
                        ) : (
                            <ul className="divide-y divide-pacho-navy/10 list-none p-0 m-0">
                                {logos.map((logo, index) => (
                                    <li key={logo.id} className="flex items-center gap-4 px-4 py-3">
                                        <div className="w-16 h-16 rounded-md border border-pacho-navy/10 bg-paper-alt flex items-center justify-center p-2 shrink-0">
                                            <img src={logo.image_url} alt="" className="max-w-full max-h-full object-contain" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-pacho-navy truncate">{logo.title}</p>
                                            <p className="text-xs text-pacho-navy/50 truncate">{logo.link_url}</p>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button type="button" title="Subir" disabled={index === 0} onClick={() => handleMove(index, -1)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy disabled:opacity-30">
                                                <ChevronUp size={16} />
                                            </button>
                                            <button type="button" title="Bajar" disabled={index === logos.length - 1} onClick={() => handleMove(index, 1)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy disabled:opacity-30">
                                                <ChevronDown size={16} />
                                            </button>
                                            <button type="button" title={logo.is_visible ? 'Ocultar' : 'Mostrar'} onClick={() => handleToggleVisible(logo)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy">
                                                {logo.is_visible ? <Eye size={16} /> : <EyeOff size={16} />}
                                            </button>
                                            <button type="button" title="Editar" onClick={() => openEditForm(logo)} className="p-1.5 text-pacho-navy/60 hover:text-pacho-navy">
                                                <Pencil size={16} />
                                            </button>
                                            <button type="button" title="Eliminar" onClick={() => handleDelete(logo)} className="p-1.5 text-red-500 hover:text-red-700">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {showForm && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
                                <div className="p-6 border-b border-pacho-navy/10 flex items-center justify-between">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                        {editingId ? 'Editar logo' : 'Nuevo logo'}
                                    </h2>
                                    <button type="button" onClick={() => setShowForm(false)} className="text-pacho-navy/40 hover:text-pacho-navy">
                                        <X size={18} />
                                    </button>
                                </div>
                                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Nombre de la entidad / enlace *</label>
                                        <input
                                            required
                                            className={inputClass}
                                            value={formData.title}
                                            onChange={e => setFormData(f => ({ ...f, title: e.target.value }))}
                                            placeholder="Ej. Presidencia de la República"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">URL de destino *</label>
                                        <input
                                            required
                                            maxLength={255}
                                            className={inputClass}
                                            value={formData.link_url}
                                            onChange={e => setFormData(f => ({ ...f, link_url: e.target.value }))}
                                            placeholder="https://..."
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Logo / ícono *</label>
                                        {formData.image_url ? (
                                            <div className="flex items-center gap-3">
                                                <img src={formData.image_url} alt="" className="w-16 h-16 object-contain rounded-md border border-pacho-navy/10 bg-paper-alt p-1" />
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData(f => ({ ...f, image_url: '', media_id: undefined }))}
                                                    className="text-xs text-red-500 hover:underline flex items-center gap-1"
                                                >
                                                    <X size={13} /> Quitar logo
                                                </button>
                                            </div>
                                        ) : (
                                            <label className={`flex items-center gap-2 px-3 py-2 border border-dashed rounded-md text-xs cursor-pointer transition-colors ${!formData.title || isUploading
                                                    ? 'border-pacho-navy/15 text-pacho-navy/30 cursor-not-allowed'
                                                    : 'border-pacho-navy/30 text-pacho-navy/60 hover:border-pacho-green hover:text-pacho-green'
                                                }`}>
                                                <ImagePlus size={15} />
                                                {isUploading ? 'Subiendo logo…' : 'Subir logo (JPG, PNG, WEBP o SVG · máx. 5 MB)'}
                                                <input
                                                    type="file"
                                                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                                    disabled={!formData.title || isUploading}
                                                    onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); }}
                                                    className="hidden"
                                                />
                                            </label>
                                        )}
                                        {!formData.title && !formData.image_url && (
                                            <p className="text-xs text-amber-600 mt-1">Escribe el nombre para habilitar la subida.</p>
                                        )}
                                        {uploadError && <p className="text-xs text-red-600 mt-1">{uploadError}</p>}
                                    </div>

                                    <div className="flex gap-3 justify-end pt-2">
                                        <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button
                                            type="submit"
                                            disabled={isSaving || !formData.image_url}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                                        >
                                            {isSaving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar logo'}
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

export default AdminFooterLogosPage;