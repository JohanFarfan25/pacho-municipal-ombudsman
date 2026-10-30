import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useConfirm } from '../../context/ConfirmContext';
import { Tag, Plus, Pencil, Trash2, X } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface CategoryData {
    id: number;
    name: string;
    slug: string;
}

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';
const labelClass = 'block text-xs font-medium text-pacho-navy/70 mb-1';

const AdminCategoriesPage: React.FC = () => {
    const confirm = useConfirm();
    const [categories, setCategories] = useState<CategoryData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [name, setName] = useState('');
    const [slug, setSlug] = useState('');
    const [formError, setFormError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const fetchCategories = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/categories');
            setCategories(res.data.data ?? []);
            setError('');
        } catch {
            setError('No se pudieron cargar las categorías.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchCategories(); }, [fetchCategories]);

    const openCreateForm = () => {
        setEditingId(null);
        setName('');
        setSlug('');
        setFormError('');
        setShowForm(true);
    };

    const openEditForm = (category: CategoryData) => {
        setEditingId(category.id);
        setName(category.name);
        setSlug(category.slug);
        setFormError('');
        setShowForm(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setFormError('');
        const payload = { name, slug: slug || null };
        try {
            if (editingId) {
                await apiClient.put(`/admin/categories/${editingId}`, payload);
            } else {
                await apiClient.post('/admin/categories', payload);
            }
            setShowForm(false);
            await fetchCategories();
        } catch (caught) {
            const err = caught as ApiError;
            const errors = err.response?.data?.errors;
            const firstError = errors ? (Object.values(errors)[0] as string[])?.[0] : null;
            setFormError(firstError ?? err.response?.data?.message ?? 'No se pudo guardar la categoría.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (category: CategoryData) => {
        const ok = await confirm({
            title: 'Eliminar categoría',
            message: `¿Eliminar la categoría "${category.name}"? Las noticias que ya la usan conservarán el texto, pero dejará de estar disponible para elegirla.`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/categories/${category.id}`);
            await fetchCategories();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'No se pudo eliminar la categoría.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Categorías</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Clasificación reutilizable para noticias y otros contenidos del portal.</p>
                        </div>
                        <button
                            onClick={openCreateForm}
                            className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                        >
                            <Plus size={16} /> Nueva categoría
                        </button>
                    </div>

                    {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-6 max-w-2xl">{error}</div>}

                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden w-full p-8">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : categories.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <Tag size={40} className="mx-auto mb-3" />
                                <p>No hay categorías creadas aún.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-sm">
                                    <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                        <tr>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Nombre</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Slug</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pacho-navy/10">
                                        {categories.map(category => (
                                            <tr key={category.id} className="hover:bg-paper-alt transition-colors">
                                                <td className="py-3 px-4 font-medium text-pacho-navy">{category.name}</td>
                                                <td className="py-3 px-4 font-mono text-xs text-pacho-navy/50">{category.slug}</td>
                                                <td className="py-3 px-4 flex gap-3">
                                                    <button onClick={() => openEditForm(category)} className="text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1">
                                                        <Pencil size={12} /> Editar
                                                    </button>
                                                    <button onClick={() => handleDelete(category)} className="text-red-500 hover:underline text-xs font-medium flex items-center gap-1">
                                                        <Trash2 size={12} /> Eliminar
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {showForm && (
                        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setShowForm(false)}>
                            <form
                                onSubmit={handleSubmit}
                                onClick={e => e.stopPropagation()}
                                className="bg-white rounded-lg shadow-xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-6 space-y-4"
                            >
                                <div className="flex items-center justify-between">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                        {editingId ? 'Editar categoría' : 'Nueva categoría'}
                                    </h2>
                                    <button type="button" onClick={() => setShowForm(false)} className="text-pacho-navy/40 hover:text-pacho-navy">
                                        <X size={18} />
                                    </button>
                                </div>

                                {formError && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2">{formError}</div>}

                                <div>
                                    <label className={labelClass}>Nombre *</label>
                                    <input required className={inputClass} value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Institucional" />
                                </div>
                                <div>
                                    <label className={labelClass}>Slug (opcional, se genera del nombre)</label>
                                    <input className={inputClass} value={slug} onChange={e => setSlug(e.target.value)} placeholder="institucional" />
                                </div>

                                <div className="flex gap-3 justify-end pt-2 border-t border-pacho-navy/10">
                                    <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={isSaving} className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                                        {isSaving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear categoría'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminCategoriesPage;