import React, { useEffect, useState, useCallback, useRef } from 'react';
import { apiClient } from '../../api/client';
import { useNavigate } from 'react-router-dom';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { Pagination } from '../../components/common/Pagination';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import { Plus, Pencil, FileText } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface Page {
    id: number;
    title: string;
    slug: string;
    status: string;
    created_at: string;
    updated_at: string;
}

const statusColors: Record<string, string> = {
    published: 'bg-green-100 text-green-700',
    draft: 'bg-yellow-100 text-yellow-700',
    archived: 'bg-gray-100 text-gray-600',
};

const AdminPagesPage: React.FC = () => {
    const navigate = useNavigate();
    const confirm = useConfirm();
    const { hasPermission } = useAuth();
    const canCreate = hasPermission('pages.create');
    const canEdit = hasPermission('pages.edit');
    const canPublish = hasPermission('pages.publish');
    const canArchive = hasPermission('pages.archive');
    const [pages, setPages] = useState<Page[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
    // Evita que una respuesta lenta de una búsqueda anterior pise a la más reciente.
    const requestIdRef = useRef(0);

    // Debounce de la búsqueda: espera 300 ms sin escribir y vuelve a la página 1.
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchPages = useCallback(async () => {
        const requestId = ++requestIdRef.current;
        setIsLoading(true);
        try {
            const params: Record<string, string | number> = { per_page: 20, page };
            if (debouncedSearch) params.search = debouncedSearch;
            const res = await apiClient.get('/admin/pages', { params });
            if (requestId !== requestIdRef.current) return;
            setPages(res.data.data ?? []);
            setMeta({
                total: typeof res.data.total === 'number' ? res.data.total : (res.data.data ?? []).length,
                current_page: res.data.current_page ?? 1,
                last_page: res.data.last_page ?? 1,
            });
        } catch (e) {
            if (requestId === requestIdRef.current) console.error(e);
        } finally {
            if (requestId === requestIdRef.current) setIsLoading(false);
        }
    }, [page, debouncedSearch]);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchPages(); }, [fetchPages]);

    const handleDelete = async (id: number) => {
        const ok = await confirm({
            title: 'Archivar página',
            message: '¿Seguro que deseas archivar (borrar lógico) esta página?',
            confirmLabel: 'Archivar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/pages/${id}`);
            fetchPages();
        } catch {
            alert('No se pudo archivar la página.');
        }
    };

    const handlePublish = async (id: number, current: string) => {
        const newStatus = current === 'published' ? 'draft' : 'published';
        try {
            // El cambio de estado tiene su propio endpoint (permiso pages.publish).
            await apiClient.patch(`/admin/pages/${id}/status`, { status: newStatus });
            fetchPages();
        } catch (caught) {
            const e = caught as ApiError;
            alert(e.response?.data?.message ?? 'Error al cambiar estado.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Gestor de Páginas</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Total: <strong>{meta.total}</strong> páginas</p>
                        </div>
                        {canCreate && (
                            <button
                                id="btn-new-page"
                                onClick={() => navigate('/admin/paginas/nueva')}
                                className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                            >
                                <Plus size={16} /> Nueva Página
                            </button>
                        )}
                    </div>

                    <div className="mb-4">
                        <input
                            type="search"
                            placeholder="Buscar páginas…"
                            aria-label="Buscar páginas"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full max-w-sm px-4 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                        />
                    </div>

                    <div className="bg-white rounded-lg border border-pacho-navy/10 overflow-hidden">
                        {isLoading ? (
                            <div className="flex justify-center py-16">
                                <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                            </div>
                        ) : pages.length === 0 ? (
                            <div className="text-center py-16 text-pacho-navy/40">
                                <FileText size={40} className="mx-auto mb-3" />
                                <p>No hay páginas creadas aún.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[640px] text-sm">
                                    <thead className="bg-paper-alt border-b border-pacho-navy/10">
                                        <tr>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Título</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Slug</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Estado</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Actualizado</th>
                                            <th className="text-left py-3 px-4 text-pacho-navy/60 font-semibold">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-pacho-navy/10">
                                        {pages.map(page => (
                                            <tr key={page.id} className="hover:bg-paper-alt transition-colors">
                                                <td className="py-3 px-4 font-medium text-pacho-navy">{page.title}</td>
                                                <td className="py-3 px-4 font-mono text-xs text-pacho-navy/50">/{page.slug}</td>
                                                <td className="py-3 px-4">
                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${statusColors[page.status] || 'bg-gray-100 text-gray-600'}`}>
                                                        {page.status === 'published' ? 'Publicada' : page.status === 'draft' ? 'Borrador' : 'Archivada'}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-pacho-navy/50 text-xs">{new Date(page.updated_at).toLocaleDateString('es-CO')}</td>
                                                <td className="py-3 px-4 flex gap-3">
                                                    {canEdit && (
                                                        <button
                                                            onClick={() => navigate(`/admin/paginas/${page.id}`)}
                                                            className="text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1"
                                                        >
                                                            <Pencil size={12} /> Editar
                                                        </button>
                                                    )}
                                                    {canPublish && (
                                                        <button
                                                            onClick={() => handlePublish(page.id, page.status)}
                                                            className="text-pacho-blue hover:underline text-xs font-medium"
                                                        >
                                                            {page.status === 'published' ? 'Despublicar' : 'Publicar'}
                                                        </button>
                                                    )}
                                                    {canArchive && (
                                                        <button
                                                            onClick={() => handleDelete(page.id)}
                                                            className="text-red-500 hover:underline text-xs font-medium"
                                                        >
                                                            Archivar
                                                        </button>
                                                    )}
                                                    {!canEdit && !canPublish && !canArchive && (
                                                        <span className="text-xs text-pacho-navy/40">Solo lectura</span>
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
                        label="Paginación de páginas"
                    />
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminPagesPage;