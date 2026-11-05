import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { Pagination } from '../../components/common/Pagination';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import { FolderOpen, Plus, Pencil } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface Document {
    id: number;
    title: string;
    description: string | null;
    norm_type: string | null;
    expedition_date: string | null;
    publication_date: string | null;
    validity: 'vigente' | 'derogada' | 'modificada';
    file_format: string | null;
    file_size: number | null;
    download_url?: string;
    created_at: string;
    page_id: number | null;
    page?: { id: number; title: string; slug: string } | null;
}

interface PageOption {
    id: number;
    title: string;
    slug: string;
}

const VALIDITY_LABELS: Record<Document['validity'], string> = {
    vigente: 'Vigente',
    derogada: 'Derogada',
    modificada: 'Modificada',
};

const VALIDITY_COLORS: Record<Document['validity'], string> = {
    vigente: 'bg-green-100 text-green-700',
    derogada: 'bg-red-100 text-red-700',
    modificada: 'bg-amber-100 text-amber-700',
};

// Solo la fecha (YYYY-MM-DD): el backend devuelve fecha/hora ISO completa
// y el input type="date" necesita exactamente ese formato para mostrarla.
const toDateInput = (value: string | null) => (value ? value.slice(0, 10) : '');

const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '';
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const emptyForm = {
    title: '',
    description: '',
    norm_type: '',
    validity: 'vigente' as Document['validity'],
    expedition_date: '',
    publication_date: '',
    page_id: '' as number | '',
};

const AdminDocumentsPage: React.FC = () => {
    const confirm = useConfirm();
    const { hasPermission } = useAuth();
    const canUpload = hasPermission('documents.upload');
    const canDelete = hasPermission('documents.delete');
    const [documents, setDocuments] = useState<Document[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingFile, setEditingFile] = useState<{ download_url?: string; file_format: string | null; file_size: number | null } | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [formData, setFormData] = useState(emptyForm);
    const [isSaving, setIsSaving] = useState(false);
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
    const [page, setPage] = useState(1);
    const [pages, setPages] = useState<PageOption[]>([]);
    // El listado de páginas exige pages.view; si no se tiene, el selector se
    // deshabilita con un aviso en vez de fallar.
    const [pagesUnavailable, setPagesUnavailable] = useState(false);

    const fetchDocuments = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/documents', { params: { per_page: 20, page } });
            setDocuments(res.data.data ?? []);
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
    useEffect(() => { fetchDocuments(); }, [fetchDocuments]);
    useEffect(() => {
        apiClient.get('/admin/pages', { params: { per_page: 100 } })
            .then(res => setPages(res.data.data ?? []))
            .catch(() => setPagesUnavailable(true));
    }, []);

    const openCreateForm = () => {
        setEditingId(null);
        setEditingFile(null);
        setFormData(emptyForm);
        setFile(null);
        setShowForm(true);
    };

    const openEditForm = (doc: Document) => {
        setEditingId(doc.id);
        setEditingFile({ download_url: doc.download_url, file_format: doc.file_format, file_size: doc.file_size });
        setFormData({
            title: doc.title,
            description: doc.description ?? '',
            norm_type: doc.norm_type ?? '',
            validity: doc.validity ?? 'vigente',
            expedition_date: toDateInput(doc.expedition_date),
            publication_date: toDateInput(doc.publication_date),
            page_id: doc.page_id ?? '',
        });
        setFile(null);
        setShowForm(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingId && !file) { alert('Selecciona un archivo (PDF, DOC, DOCX, XLS o XLSX).'); return; }
        setIsSaving(true);
        try {
            const fd = new FormData();
            fd.append('title', formData.title);
            fd.append('description', formData.description);
            fd.append('norm_type', formData.norm_type);
            fd.append('validity', formData.validity);
            fd.append('expedition_date', formData.expedition_date);
            fd.append('publication_date', formData.publication_date);
            fd.append('page_id', formData.page_id.toString());
            if (file) fd.append('file', file);

            if (editingId) {
                // Laravel no parsea de forma confiable cuerpos multipart/form-data en verbos PUT reales;
                // se envía como POST con _method=PUT (spoofing estándar) para que el archivo llegue bien.
                fd.append('_method', 'PUT');
                await apiClient.post(`/admin/documents/${editingId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            } else {
                await apiClient.post('/admin/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            }

            setShowForm(false);
            setEditingId(null);
            setEditingFile(null);
            setFile(null);
            setFormData(emptyForm);
            fetchDocuments();
        } catch (caught) {
            const err = caught as ApiError;
            alert(err.response?.data?.message ?? 'Error al guardar el documento.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Archivar documento',
            message: '¿Archivar (borrar lógico) este documento?',
            confirmLabel: 'Archivar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/documents/${id}`);
            fetchDocuments();
        } catch {
            alert('No se pudo archivar el documento.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Documentos y Normatividad</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Total: <strong>{meta.total}</strong> documentos</p>
                        </div>
                        {canUpload && (
                            <button
                                id="btn-new-document"
                                onClick={openCreateForm}
                                className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                            >
                                <Plus size={16} /> Subir Documento
                            </button>
                        )}
                    </div>

                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : documents.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <FolderOpen size={40} className="mx-auto mb-3" />
                                <p>No hay documentos cargados aún.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-sm">
                                    <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                        <tr>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Título</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Tipo de norma</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Vigencia</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Página</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Publicación</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pacho-navy/10">
                                        {documents.map(doc => (
                                            <tr key={doc.id} className="hover:bg-paper-alt">
                                                <td className="py-3 px-4 font-medium text-pacho-navy max-w-xs truncate">{doc.title}</td>
                                                <td className="py-3 px-4 text-pacho-navy/70">{doc.norm_type || '—'}</td>
                                                <td className="py-3 px-4">
                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${VALIDITY_COLORS[doc.validity]}`}>
                                                        {VALIDITY_LABELS[doc.validity]}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-pacho-navy/70">
                                                    {doc.page ? (
                                                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-pacho-blue/10 text-pacho-blue">{doc.page.title}</span>
                                                    ) : (
                                                        <span className="text-pacho-navy/30 text-xs italic">Sin asignar</span>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4 text-pacho-navy/70">{toDateInput(doc.publication_date) || '—'}</td>
                                                <td className="py-3 px-4 flex gap-3">
                                                    {doc.download_url && (
                                                        <a href={doc.download_url} target="_blank" rel="noopener noreferrer" className="text-pacho-blue hover:underline text-xs font-medium">Ver</a>
                                                    )}
                                                    {canUpload && (
                                                        <button onClick={() => openEditForm(doc)} className="text-pacho-navy/60 hover:text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1">
                                                            <Pencil size={12} /> Editar
                                                        </button>
                                                    )}
                                                    {canDelete && (
                                                        <button onClick={() => handleDelete(doc.id)} className="text-red-500 hover:underline text-xs font-medium">Archivar</button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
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
                        label="Paginación de documentos"
                    />

                    {showForm && (
                        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
                            <div className="bg-white rounded-lg shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
                                <div className="p-6 border-b border-pacho-navy/10">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                        {editingId ? 'Editar Documento' : 'Subir Documento Oficial'}
                                    </h2>
                                </div>
                                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Título del Documento</label>
                                        <input type="text" value={formData.title} onChange={e => setFormData(f => ({ ...f, title: e.target.value }))} required placeholder="Ej: Resolución de Manuales de Funciones" className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Descripción (opcional)</label>
                                        <textarea rows={2} value={formData.description} onChange={e => setFormData(f => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Tipo de norma</label>
                                            <input type="text" value={formData.norm_type} onChange={e => setFormData(f => ({ ...f, norm_type: e.target.value }))} placeholder="Resolución, Circular, Auto…" className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Vigencia</label>
                                            <select value={formData.validity} onChange={e => setFormData(f => ({ ...f, validity: e.target.value as Document['validity'] }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green">
                                                <option value="vigente">Vigente</option>
                                                <option value="derogada">Derogada</option>
                                                <option value="modificada">Modificada</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Fecha de expedición</label>
                                            <input type="date" value={formData.expedition_date} onChange={e => setFormData(f => ({ ...f, expedition_date: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Fecha de publicación</label>
                                            <input type="date" value={formData.publication_date} onChange={e => setFormData(f => ({ ...f, publication_date: e.target.value }))} className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">Página donde se debe mostrar</label>
                                        <select
                                            value={formData.page_id}
                                            onChange={e => setFormData(f => ({ ...f, page_id: e.target.value ? Number(e.target.value) : '' }))}
                                            disabled={pagesUnavailable}
                                            className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                        >
                                            <option value="">Ninguna (no se mostrará en el portal público)</option>
                                            {pages.map(p => (
                                                <option key={p.id} value={p.id}>{p.title}</option>
                                            ))}
                                        </select>
                                        {pagesUnavailable && (
                                            <p className="text-xs text-pacho-navy/50 mt-1">Asignar el documento a una página requiere permiso de consulta de páginas.</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-pacho-navy/80 mb-1">
                                            Archivo {editingId ? '(opcional — deja vacío para conservar el actual)' : '(PDF, DOC, DOCX, XLS o XLSX)'}
                                        </label>
                                        {editingFile?.download_url && (
                                            <a
                                                href={editingFile.download_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-2 mb-2 px-3 py-2 bg-paper-alt border border-pacho-navy/10 rounded-md text-xs text-pacho-navy/70 hover:text-pacho-blue transition-colors"
                                            >
                                                <FolderOpen size={14} className="shrink-0" />
                                                Archivo actual: <span className="font-medium uppercase">{editingFile.file_format}</span>
                                                {editingFile.file_size ? ` · ${formatFileSize(editingFile.file_size)}` : ''}
                                                <span className="ml-auto underline">Ver</span>
                                            </a>
                                        )}
                                        <input
                                            id="doc-file-input"
                                            type="file"
                                            accept=".pdf,.doc,.docx,.xls,.xlsx"
                                            onChange={e => setFile(e.target.files?.[0] ?? null)}
                                            required={!editingId}
                                            className="w-full text-sm text-pacho-navy/60 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-pacho-green/10 file:text-pacho-green hover:file:bg-pacho-green/20"
                                        />
                                    </div>
                                    <div className="flex gap-3 justify-end pt-2">
                                        <button type="button" onClick={() => { setShowForm(false); setEditingFile(null); }} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button
                                            type="submit"
                                            id="btn-upload-document"
                                            disabled={isSaving}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                                        >
                                            {isSaving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Subir Documento'}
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

export default AdminDocumentsPage;