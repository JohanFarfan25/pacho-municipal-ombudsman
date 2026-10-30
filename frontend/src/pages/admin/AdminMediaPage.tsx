import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { Pagination } from '../../components/common/Pagination';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import { Image, Plus } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface MediaItem {
    id: number;
    file_name: string;
    alt_text: string;
    mime_type: string;
    size: number;
    url: string;
    created_at: string;
}

const AdminMediaPage: React.FC = () => {
    const confirm = useConfirm();
    const { hasPermission } = useAuth();
    const canUpload = hasPermission('media.upload');
    const canDelete = hasPermission('media.delete');
    const [media, setMedia] = useState<MediaItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [altText, setAltText] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [editItem, setEditItem] = useState<MediaItem | null>(null);
    const [editAlt, setEditAlt] = useState('');
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });

    const fetchMedia = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/media', { params: { per_page: 30, page } });
            setMedia(res.data.data ?? []);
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
    useEffect(() => { fetchMedia(); }, [fetchMedia]);

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) { alert('Selecciona una imagen.'); return; }
        if (!altText.trim()) { alert('El texto alternativo (alt_text) es obligatorio para cumplir WCAG 2.1.'); return; }
        setIsSaving(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('alt_text', altText);
            await apiClient.post('/admin/media', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            setShowForm(false);
            setFile(null);
            setAltText('');
            fetchMedia();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'Error al subir la imagen.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleUpdateAlt = async () => {
        if (!editItem) return;
        try {
            await apiClient.put(`/admin/media/${editItem.id}`, { alt_text: editAlt });
            setEditItem(null);
            fetchMedia();
        } catch {
            alert('Error al actualizar el texto alternativo.');
        }
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Eliminar archivo',
            message: '¿Eliminar este archivo multimedia?',
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/media/${id}`);
            fetchMedia();
        } catch {
            alert('No se pudo eliminar el archivo.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Gestor Multimedia</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Imágenes del portal institucional · Requiere texto alternativo (WCAG 2.1 AA)</p>
                        </div>
                        {canUpload && (
                            <button
                                id="btn-upload-media"
                                onClick={() => setShowForm(true)}
                                className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                            >
                                <Plus size={16} /> Subir Imagen
                            </button>
                        )}
                    </div>

                    {isLoading ? (
                        <div className="flex justify-center py-16">
                            <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                        </div>
                    ) : media.length === 0 ? (
                        <div className="text-center py-16 text-pacho-navy/40 bg-white rounded-lg border border-pacho-navy/10">
                            <Image size={40} className="mx-auto mb-3" />
                            <p>No hay archivos multimedia cargados.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                            {media.map(item => (
                                <div key={item.id} className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden group relative">
                                    <div className="aspect-square overflow-hidden bg-paper-alt">
                                        <img
                                            src={item.url}
                                            alt={item.alt_text}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect width="100" height="100" fill="%23f2efe6"/%3E%3C/svg%3E'; }}
                                        />
                                    </div>
                                    <div className="p-3">
                                        <p className="text-xs text-pacho-navy/70 line-clamp-2 mb-2" title={item.alt_text}>
                                            {item.alt_text || <span className="text-red-500 italic">Sin alt text</span>}
                                        </p>
                                        {(canUpload || canDelete) && (
                                            <div className="flex gap-2">
                                                {canUpload && (
                                                    <button
                                                        onClick={() => { setEditItem(item); setEditAlt(item.alt_text); }}
                                                        className="flex-1 text-xs text-pacho-blue hover:underline font-medium"
                                                    >
                                                        Editar alt
                                                    </button>
                                                )}
                                                {canDelete && (
                                                    <button
                                                        onClick={() => handleDelete(item.id)}
                                                        className="ml-auto text-xs text-red-500 hover:underline font-medium"
                                                    >
                                                        Eliminar
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <Pagination
                        className="mt-4"
                        currentPage={meta.current_page}
                        lastPage={meta.last_page}
                        total={meta.total}
                        onPageChange={setPage}
                        label="Paginación de archivos multimedia"
                    />

                    {/* Upload Modal */}
                    {showForm && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
                                <div className="p-6 border-b border-pacho-navy/10">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">Subir Imagen</h2>
                                    <p className="text-xs text-pacho-navy/50 mt-1">El texto alternativo es obligatorio por WCAG 2.1 Art. 1.1.1</p>
                                </div>
                                <form onSubmit={handleUpload} className="p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Archivo de Imagen</label>
                                        <input
                                            id="media-file-input"
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif"
                                            onChange={e => setFile(e.target.files?.[0] ?? null)}
                                            required
                                            className="w-full text-sm text-pacho-navy/60 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-pacho-green/10 file:text-pacho-green hover:file:bg-pacho-green/20"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="media-alt-text" className="block text-sm font-medium text-pacho-navy/80 mb-1">
                                            Texto Alternativo (alt_text) <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            id="media-alt-text"
                                            type="text"
                                            value={altText}
                                            onChange={e => setAltText(e.target.value)}
                                            required
                                            placeholder="Describe la imagen para lectores de pantalla…"
                                            className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                        />
                                        <p className="text-xs text-pacho-navy/40 mt-1">Obligatorio — Criterio de Conformidad WCAG 2.1 SC 1.1.1</p>
                                    </div>
                                    <div className="flex gap-3 justify-end pt-2">
                                        <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button
                                            type="submit"
                                            id="btn-confirm-upload-media"
                                            disabled={isSaving}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                                        >
                                            {isSaving ? 'Subiendo…' : 'Subir Imagen'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* Edit alt modal */}
                    {editItem && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-sm max-h-[90vh] overflow-y-auto">
                                <div className="p-6 border-b border-pacho-navy/10">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">Editar Texto Alternativo</h2>
                                </div>
                                <div className="p-6 space-y-4">
                                    <div className="rounded-md overflow-hidden bg-paper-alt mb-3">
                                        <img src={editItem.url} alt={editItem.alt_text} className="w-full h-40 object-cover" />
                                    </div>
                                    <div>
                                        <label htmlFor="edit-alt-text" className="block text-sm font-medium text-pacho-navy/80 mb-1">Texto Alternativo</label>
                                        <input
                                            id="edit-alt-text"
                                            type="text"
                                            value={editAlt}
                                            onChange={e => setEditAlt(e.target.value)}
                                            className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                        />
                                    </div>
                                </div>
                                <div className="p-6 border-t border-pacho-navy/10 flex gap-3 justify-end">
                                    <button onClick={() => setEditItem(null)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                    <button
                                        onClick={handleUpdateAlt}
                                        id="btn-save-alt-text"
                                        className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark text-white rounded-md font-medium"
                                    >
                                        Guardar
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminMediaPage;