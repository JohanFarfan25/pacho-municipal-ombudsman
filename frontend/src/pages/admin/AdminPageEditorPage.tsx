import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { ArrowLeft, Save } from 'lucide-react';
import { PageSectionsEditor } from '../../components/admin/PageSectionsEditor';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../utils/apiError';

interface PageFormData {
    title: string;
    slug: string;
    summary: string;
    status: 'draft' | 'published' | 'archived';
    order: number;
    meta_title: string;
    meta_description: string;
}

const emptyForm: PageFormData = {
    title: '',
    slug: '',
    summary: '',
    status: 'draft',
    order: 0,
    meta_title: '',
    meta_description: '',
};

const STATUS_META: Record<PageFormData['status'], { label: string; dot: string }> = {
    draft: { label: 'Borrador', dot: 'bg-amber-500' },
    published: { label: 'Publicada', dot: 'bg-pacho-green' },
    archived: { label: 'Archivada', dot: 'bg-pacho-navy/40' },
};

const fieldInputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';
const fieldLabelClass = 'block text-xs font-medium text-pacho-navy/70 mb-1';

const AdminPageEditorPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const isEditing = Boolean(id);
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    // Publicar / despublicar / archivar exige pages.publish y va por su propio
    // endpoint (PATCH /admin/pages/{id}/status), nunca dentro del PUT.
    const canPublish = hasPermission('pages.publish');

    const [form, setForm] = useState<PageFormData>(emptyForm);
    const [originalStatus, setOriginalStatus] = useState<PageFormData['status']>('draft');
    const [isLoading, setIsLoading] = useState(isEditing);
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [generalError, setGeneralError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    // Al cambiar de página editada se reinicia la carga durante el render
    const [prevId, setPrevId] = useState(id);
    if (prevId !== id) {
        setPrevId(id);
        setIsLoading(isEditing);
    }

    useEffect(() => {
        if (!isEditing) return;
        apiClient.get(`/admin/pages/${id}`)
            .then(res => {
                const p = res.data.data;
                setForm({
                    title: p.title ?? '',
                    slug: p.slug ?? '',
                    summary: p.summary ?? '',
                    status: p.status ?? 'draft',
                    order: p.order ?? 0,
                    meta_title: p.meta_title ?? '',
                    meta_description: p.meta_description ?? '',
                });
                setOriginalStatus(p.status ?? 'draft');
            })
            .catch(() => setGeneralError('No se pudo cargar la información de la página.'))
            .finally(() => setIsLoading(false));
    }, [id, isEditing]);

    const handleChange = (field: keyof PageFormData, value: string | number) => {
        setForm(f => ({ ...f, [field]: value }));
    };

    const fieldError = (field: string) => errors[field]?.[0];

    const handleSubmit = async () => {
        setIsSaving(true);
        setErrors({});
        setGeneralError('');
        setSuccessMessage('');

        const payload: Record<string, unknown> = {
            title: form.title,
            summary: form.summary || null,
            order: Number(form.order) || 0,
            meta_title: form.meta_title || null,
            meta_description: form.meta_description || null,
        };
        // El slug es opcional: si se deja vacío, el backend lo genera desde el título.
        if (form.slug) payload.slug = form.slug;

        try {
            if (isEditing) {
                await apiClient.put(`/admin/pages/${id}`, payload);
                if (canPublish && form.status !== originalStatus) {
                    await apiClient.patch(`/admin/pages/${id}/status`, { status: form.status });
                    setOriginalStatus(form.status);
                }
                setSuccessMessage('Los cambios se guardaron correctamente.');
            } else {
                // Sin pages.publish la página nueva siempre nace como borrador.
                payload.status = canPublish ? form.status : 'draft';
                const res = await apiClient.post('/admin/pages', payload);
                // Se continúa directamente en el editor de la página recién creada
                // para poder agregar sus secciones sin un paso extra de navegación.
                navigate(`/admin/paginas/${res.data.data.id}`, { replace: true });
                return;
            }
        } catch (caught) {
            const err = caught as ApiError;
            if (err.response?.status === 422) {
                setErrors(err.response.data.errors ?? {});
                setGeneralError(err.response.data.message ?? 'Revisa los campos del formulario.');
            } else {
                setGeneralError(err.response?.data?.message ?? 'No se pudo guardar la página.');
            }
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="lg:px-8 lg:pt-6">
                        <button
                            onClick={() => navigate('/admin/paginas')}
                            className="flex items-center gap-2 text-sm text-pacho-navy/60 hover:text-pacho-navy mb-4 transition-colors"
                        >
                            <ArrowLeft size={16} /> Volver al listado de páginas
                        </button>
                    </div>

                    {isLoading ? (
                        <div className="flex justify-center py-16">
                            <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                        </div>
                    ) : (
                        <div className="lg:px-8 pb-16">
                            {generalError && (
                                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">{generalError}</div>
                            )}
                            {successMessage && (
                                <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">{successMessage}</div>
                            )}

                            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_520px] gap-6 lg:gap-10 items-start">
                                {/* Columna principal: identidad de la página y su contenido en secciones */}
                                <div className="min-w-0 order-last lg:order-first">
                                    <input
                                        id="page-title"
                                        type="text"
                                        required
                                        value={form.title}
                                        onChange={e => handleChange('title', e.target.value)}
                                        placeholder="Título de la página"
                                        className="w-full font-display text-2xl sm:text-3xl font-semibold text-pacho-navy placeholder:text-pacho-navy/30 bg-transparent border-0 border-b-2 border-transparent focus:border-pacho-green focus:outline-none pb-2 transition-colors"
                                    />
                                    {fieldError('title') && <p className="text-xs text-red-600 mt-1">{fieldError('title')}</p>}

                                    <div className="flex flex-wrap items-center gap-x-1 gap-y-1 mt-3 text-sm text-pacho-navy/50">
                                        <span className="shrink-0">personeria-pacho.gov.co/</span>
                                        <input
                                            id="page-slug"
                                            type="text"
                                            value={form.slug}
                                            onChange={e => handleChange('slug', e.target.value)}
                                            placeholder="se-genera-del-título"
                                            style={{ width: `${Math.max(form.slug.length || 20, 8)}ch` }}
                                            className="font-mono max-w-full min-w-0 bg-transparent border-0 border-b border-dashed border-pacho-navy/25 focus:border-pacho-green focus:outline-none py-0.5"
                                        />
                                        <span className="inline-flex items-center gap-1.5 shrink-0 ml-auto">
                                            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[form.status].dot}`} aria-hidden="true" />
                                            {STATUS_META[form.status].label}
                                        </span>
                                    </div>
                                    {fieldError('slug') && <p className="text-xs text-red-600 mt-1">{fieldError('slug')}</p>}

                                    <textarea
                                        id="page-summary"
                                        rows={2}
                                        value={form.summary}
                                        onChange={e => handleChange('summary', e.target.value)}
                                        placeholder="Añade un resumen breve de esta página (opcional)"
                                        className="w-full mt-5 text-base text-pacho-navy/70 leading-relaxed bg-paper-alt/60 border border-transparent focus:border-pacho-navy/15 focus:bg-white rounded-md px-3 py-2 focus:outline-none resize-none placeholder:text-pacho-navy/30 transition-colors"
                                    />
                                    {fieldError('summary') && <p className="text-xs text-red-600 mt-1">{fieldError('summary')}</p>}

                                    <div className="mt-10 pt-8 border-t border-pacho-navy/10">
                                        {isEditing ? (
                                            <PageSectionsEditor pageId={Number(id)} />
                                        ) : (
                                            <div className="text-center py-10 px-4 text-sm text-pacho-navy/40 border border-dashed border-pacho-navy/20 rounded-lg">
                                                Crea la página para empezar a agregar sus secciones de contenido.
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Panel lateral: publicación y SEO — fijo junto a la página, no debajo */}
                                <aside className="space-y-5 order-first lg:order-last lg:sticky lg:top-6">
                                    <div className="bg-white border border-pacho-navy/10 rounded-lg p-5 space-y-4">
                                        <h2 className="font-display text-sm font-semibold text-pacho-navy">Publicación</h2>

                                        <div>
                                            <label htmlFor="page-status" className={fieldLabelClass}>Estado</label>
                                            <select
                                                id="page-status"
                                                value={form.status}
                                                onChange={e => handleChange('status', e.target.value as PageFormData['status'])}
                                                disabled={!canPublish}
                                                aria-describedby={!canPublish ? 'page-status-help' : undefined}
                                                className={`${fieldInputClass} disabled:bg-paper-alt disabled:cursor-not-allowed`}
                                            >
                                                <option value="draft">Borrador</option>
                                                <option value="published">Publicada</option>
                                                <option value="archived">Archivada</option>
                                            </select>
                                            {!canPublish && (
                                                <p id="page-status-help" className="text-xs text-pacho-navy/50 mt-1">
                                                    Cambiar el estado requiere el permiso de publicación de páginas.
                                                </p>
                                            )}
                                        </div>

                                        <div>
                                            <label htmlFor="page-order" className={fieldLabelClass}>Orden</label>
                                            <input
                                                id="page-order"
                                                type="number"
                                                min={0}
                                                value={form.order}
                                                onChange={e => handleChange('order', Number(e.target.value))}
                                                className={fieldInputClass}
                                            />
                                        </div>

                                        <div className="pt-2 border-t border-pacho-navy/10 space-y-2">
                                            <button
                                                type="button"
                                                onClick={handleSubmit}
                                                disabled={isSaving}
                                                className="w-full px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium flex items-center justify-center gap-2"
                                            >
                                                <Save size={16} /> {isSaving ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear página'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => navigate('/admin/paginas')}
                                                className="w-full px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>

                                    <div className="bg-white border border-pacho-navy/10 rounded-lg p-5 space-y-4">
                                        <h2 className="font-display text-sm font-semibold text-pacho-navy">Buscadores (SEO)</h2>
                                        <div>
                                            <label htmlFor="page-meta-title" className={fieldLabelClass}>Meta título</label>
                                            <input
                                                id="page-meta-title"
                                                type="text"
                                                value={form.meta_title}
                                                onChange={e => handleChange('meta_title', e.target.value)}
                                                className={fieldInputClass}
                                            />
                                            {fieldError('meta_title') && <p className="text-xs text-red-600 mt-1">{fieldError('meta_title')}</p>}
                                        </div>
                                        <div>
                                            <label htmlFor="page-meta-description" className={fieldLabelClass}>Meta descripción</label>
                                            <textarea
                                                id="page-meta-description"
                                                rows={8}
                                                maxLength={500}
                                                value={form.meta_description}
                                                onChange={e => handleChange('meta_description', e.target.value)}
                                                className={fieldInputClass}
                                            />
                                            {fieldError('meta_description') && <p className="text-xs text-red-600 mt-1">{fieldError('meta_description')}</p>}
                                        </div>
                                    </div>
                                </aside>
                            </div>
                        </div>
                    )}
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminPageEditorPage;