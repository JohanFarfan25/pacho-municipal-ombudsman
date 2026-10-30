import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useConfirm } from '../../context/ConfirmContext';
import {
    Plus, Pencil, Trash2, ChevronUp, ChevronDown, Eye, EyeOff, CornerDownRight, X, ListTree,
} from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface AdminPageOption {
    id: number;
    title: string;
    slug: string;
    status: string;
}

interface MenuItemNode {
    id: number;
    title: string;
    url: string;
    page_id: number | null;
    parent_id: number | null;
    target: '_self' | '_blank';
    order: number;
    is_active: boolean;
    children: MenuItemNode[];
}

interface MenuData {
    id: number;
    name: string;
    code: string;
    description: string | null;
    items: MenuItemNode[];
}

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';
const labelClass = 'block text-xs font-medium text-pacho-navy/70 mb-1';

type LinkType = 'page' | 'url';

interface ItemFormState {
    title: string;
    linkType: LinkType;
    url: string;
    page_id: number | '';
    parent_id: number | null;
    target: '_self' | '_blank';
    is_active: boolean;
}

const emptyForm = (parent_id: number | null): ItemFormState => ({
    title: '',
    linkType: 'page',
    url: '',
    page_id: '',
    parent_id,
    target: '_self',
    is_active: true,
});

const AdminMenusPage: React.FC = () => {
    const confirm = useConfirm();
    const [menus, setMenus] = useState<MenuData[]>([]);
    const [pages, setPages] = useState<AdminPageOption[]>([]);
    // GET /admin/pages exige pages.view: sin ese permiso se avisa y se usa URL manual.
    const [pagesUnavailable, setPagesUnavailable] = useState(false);
    const [selectedMenuId, setSelectedMenuId] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingItemId, setEditingItemId] = useState<number | null>(null);
    const [form, setForm] = useState<ItemFormState>(emptyForm(null));
    const [isSaving, setIsSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const fetchMenus = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiClient.get('/admin/menus');
            const data: MenuData[] = res.data.data ?? [];
            setMenus(data);
            setSelectedMenuId(prev => prev ?? data[0]?.id ?? null);
            setError('');
        } catch {
            setError('No se pudieron cargar los menús institucionales.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    const fetchPages = useCallback(async () => {
        try {
            const res = await apiClient.get('/admin/pages', { params: { per_page: 100 } });
            setPages(res.data.data ?? []);
            setPagesUnavailable(false);
        } catch {
            // El selector de páginas queda vacío; el admin puede usar URL manual.
            setPagesUnavailable(true);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { fetchMenus(); fetchPages(); }, [fetchMenus, fetchPages]);

    const selectedMenu = menus.find(m => m.id === selectedMenuId) ?? null;

    const openNewItemForm = (parentId: number | null) => {
        setEditingItemId(null);
        setForm(emptyForm(parentId));
        setFormError('');
        setShowForm(true);
    };

    const openEditForm = (item: MenuItemNode) => {
        setEditingItemId(item.id);
        setForm({
            title: item.title,
            linkType: item.page_id ? 'page' : 'url',
            url: item.url,
            page_id: item.page_id ?? '',
            parent_id: item.parent_id,
            target: item.target,
            is_active: item.is_active,
        });
        setFormError('');
        setShowForm(true);
    };

    const closeForm = () => setShowForm(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedMenu) return;
        setFormError('');

        if (form.linkType === 'page' && !form.page_id) {
            setFormError('Selecciona una página para vincular este ítem.');
            return;
        }
        if (form.linkType === 'url' && !form.url.trim()) {
            setFormError('Escribe la URL de destino de este ítem.');
            return;
        }

        const payload: Record<string, unknown> = {
            title: form.title,
            parent_id: form.parent_id,
            target: form.target,
            is_active: form.is_active,
        };
        if (form.linkType === 'page') {
            payload.page_id = form.page_id;
            payload.url = null;
        } else {
            payload.url = form.url.trim();
            payload.page_id = null;
        }

        setIsSaving(true);
        try {
            if (editingItemId) {
                await apiClient.put(`/admin/menu-items/${editingItemId}`, payload);
            } else {
                await apiClient.post(`/admin/menus/${selectedMenu.id}/items`, payload);
            }
            setShowForm(false);
            await fetchMenus();
        } catch (caught) {
            const err = caught as ApiError;
            const errors = err.response?.data?.errors;
            const firstError = errors ? (Object.values(errors)[0] as string[])?.[0] : null;
            setFormError(firstError ?? err.response?.data?.message ?? 'No se pudo guardar el ítem de menú.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (item: MenuItemNode) => {
        const warning = item.children.length > 0
            ? `"${item.title}" tiene ${item.children.length} ítem(s) de submenú, que también se eliminarán. ¿Continuar?`
            : `¿Eliminar el ítem "${item.title}" del menú?`;
        const ok = await confirm({
            title: 'Eliminar ítem de menú',
            message: warning,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/menu-items/${item.id}`);
            await fetchMenus();
        } catch {
            alert('No se pudo eliminar el ítem de menú.');
        }
    };

    const handleToggleActive = async (item: MenuItemNode) => {
        try {
            await apiClient.put(`/admin/menu-items/${item.id}`, { is_active: !item.is_active });
            await fetchMenus();
        } catch {
            alert('No se pudo cambiar el estado del ítem.');
        }
    };

    const handleMove = async (siblings: MenuItemNode[], index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= siblings.length) return;
        const a = siblings[index];
        const b = siblings[target];
        try {
            await Promise.all([
                apiClient.put(`/admin/menu-items/${a.id}`, { order: b.order }),
                apiClient.put(`/admin/menu-items/${b.id}`, { order: a.order }),
            ]);
            await fetchMenus();
        } catch {
            alert('No se pudo reordenar el ítem.');
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="mb-6">
                        <h1 className="font-display text-2xl font-semibold text-pacho-navy">Gestor de Menús</h1>
                        <p className="text-sm text-pacho-navy/60 mt-1">
                            Vincula páginas del portal a la navegación principal y organiza submenús (máximo 2 niveles de profundidad).
                        </p>
                    </div>

                    {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">{error}</div>}

                    {isLoading ? (
                        <div className="flex justify-center py-16">
                            <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                        </div>
                    ) : menus.length === 0 ? (
                        <div className="text-center py-16 text-pacho-navy/40 border border-dashed border-pacho-navy/20 rounded-lg">
                            <ListTree size={40} className="mx-auto mb-3" />
                            <p>No hay menús institucionales configurados aún.</p>
                        </div>
                    ) : (
                        <>
                            <div className="flex gap-2 mb-5 border-b border-pacho-navy/10">
                                {menus.map(menu => (
                                    <button
                                        key={menu.id}
                                        onClick={() => setSelectedMenuId(menu.id)}
                                        className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${selectedMenuId === menu.id
                                                ? 'border-pacho-green text-pacho-green'
                                                : 'border-transparent text-pacho-navy/50 hover:text-pacho-navy'
                                            }`}
                                    >
                                        {menu.name}
                                    </button>
                                ))}
                            </div>

                            {selectedMenu && (
                                <div className="w-full">
                                    <div className="flex justify-end mb-4">
                                        <button
                                            onClick={() => openNewItemForm(null)}
                                            className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                                        >
                                            <Plus size={16} /> Nuevo ítem de nivel superior
                                        </button>
                                    </div>

                                    {selectedMenu.items.length === 0 ? (
                                        <div className="text-center py-14 text-pacho-navy/40 border border-dashed border-pacho-navy/20 rounded-lg">
                                            <p>Este menú aún no tiene ítems.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {selectedMenu.items.map((item, index) => (
                                                <div key={item.id} className="bg-white border border-pacho-navy/10 rounded-lg overflow-hidden">
                                                    <MenuItemRow
                                                        item={item}
                                                        index={index}
                                                        total={selectedMenu.items.length}
                                                        onMove={dir => handleMove(selectedMenu.items, index, dir)}
                                                        onEdit={() => openEditForm(item)}
                                                        onDelete={() => handleDelete(item)}
                                                        onToggleActive={() => handleToggleActive(item)}
                                                        onAddChild={() => openNewItemForm(item.id)}
                                                    />
                                                    {item.children.length > 0 && (
                                                        <div className="border-t border-pacho-navy/10 bg-paper-alt/60 pl-8 pr-3 py-2 space-y-2">
                                                            {item.children.map((child, childIndex) => (
                                                                <div key={child.id} className="bg-white border border-pacho-navy/10 rounded-md">
                                                                    <MenuItemRow
                                                                        item={child}
                                                                        index={childIndex}
                                                                        total={item.children.length}
                                                                        isChild
                                                                        onMove={dir => handleMove(item.children, childIndex, dir)}
                                                                        onEdit={() => openEditForm(child)}
                                                                        onDelete={() => handleDelete(child)}
                                                                        onToggleActive={() => handleToggleActive(child)}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}

                    {showForm && (
                        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={closeForm}>
                            <form
                                onSubmit={handleSubmit}
                                onClick={e => e.stopPropagation()}
                                className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4"
                            >
                                <div className="flex items-center justify-between">
                                    <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                        {editingItemId ? 'Editar ítem de menú' : form.parent_id ? 'Nuevo ítem de submenú' : 'Nuevo ítem de menú'}
                                    </h2>
                                    <button type="button" onClick={closeForm} className="text-pacho-navy/40 hover:text-pacho-navy">
                                        <X size={18} />
                                    </button>
                                </div>

                                {formError && <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-md px-3 py-2">{formError}</div>}

                                <div>
                                    <label className={labelClass}>Título *</label>
                                    <input required className={inputClass} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                                </div>

                                <div>
                                    <label className={labelClass}>Destino del enlace</label>
                                    <div className="flex gap-4 text-sm text-pacho-navy/80 mb-2">
                                        <label className="flex items-center gap-1.5">
                                            <input type="radio" checked={form.linkType === 'page'} onChange={() => setForm(f => ({ ...f, linkType: 'page' }))} />
                                            Página del portal
                                        </label>
                                        <label className="flex items-center gap-1.5">
                                            <input type="radio" checked={form.linkType === 'url'} onChange={() => setForm(f => ({ ...f, linkType: 'url' }))} />
                                            URL manual
                                        </label>
                                    </div>
                                    {form.linkType === 'page' ? (
                                        <select
                                            className={inputClass}
                                            value={form.page_id}
                                            onChange={e => setForm(f => ({ ...f, page_id: e.target.value ? Number(e.target.value) : '' }))}
                                        >
                                            <option value="">Selecciona una página…</option>
                                            {pages.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.title} (/{p.slug}) {p.status !== 'published' ? '· borrador' : ''}
                                                </option>
                                            ))}
                                        </select>
                                    ) : (
                                        <input
                                            className={inputClass}
                                            placeholder="/transparencia o https://..."
                                            value={form.url}
                                            onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
                                        />
                                    )}
                                    {form.linkType === 'page' && pagesUnavailable && (
                                        <p className="text-xs text-amber-700 mt-1">
                                            No tienes permiso para consultar las páginas del CMS; usa la opción "URL manual".
                                        </p>
                                    )}
                                    {form.linkType === 'page' && (
                                        <p className="text-xs text-pacho-navy/40 mt-1">
                                            Si la página está en borrador, el ítem quedará listo pero no será visible al público hasta publicarla.
                                        </p>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className={labelClass}>Destino</label>
                                        <select className={inputClass} value={form.target} onChange={e => setForm(f => ({ ...f, target: e.target.value as '_self' | '_blank' }))}>
                                            <option value="_self">Misma pestaña</option>
                                            <option value="_blank">Pestaña nueva</option>
                                        </select>
                                    </div>
                                    <div className="flex items-end pb-2">
                                        <label className="flex items-center gap-2 text-sm text-pacho-navy/70">
                                            <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
                                            Activo
                                        </label>
                                    </div>
                                </div>

                                <div className="flex gap-3 justify-end pt-2 border-t border-pacho-navy/10">
                                    <button type="button" onClick={closeForm} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={isSaving} className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                                        {isSaving ? 'Guardando…' : editingItemId ? 'Guardar cambios' : 'Crear ítem'}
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

interface MenuItemRowProps {
    item: MenuItemNode;
    index: number;
    total: number;
    isChild?: boolean;
    onMove: (direction: -1 | 1) => void;
    onEdit: () => void;
    onDelete: () => void;
    onToggleActive: () => void;
    onAddChild?: () => void;
}

const MenuItemRow: React.FC<MenuItemRowProps> = ({ item, index, total, isChild, onMove, onEdit, onDelete, onToggleActive, onAddChild }) => (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 flex items-center gap-2">
            {isChild && <CornerDownRight size={14} className="text-pacho-navy/30 shrink-0" aria-hidden="true" />}
            <div className="min-w-0">
                <p className={`text-sm font-medium text-pacho-navy truncate ${!item.is_active ? 'opacity-40' : ''}`}>{item.title}</p>
                <p className="text-xs text-pacho-navy/50 font-mono truncate">{item.url}{item.page_id ? ' · página vinculada' : ''}</p>
            </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
            <button type="button" title="Subir" disabled={index === 0} onClick={() => onMove(-1)} className="p-1.5 text-pacho-navy/50 hover:text-pacho-navy disabled:opacity-30">
                <ChevronUp size={15} />
            </button>
            <button type="button" title="Bajar" disabled={index === total - 1} onClick={() => onMove(1)} className="p-1.5 text-pacho-navy/50 hover:text-pacho-navy disabled:opacity-30">
                <ChevronDown size={15} />
            </button>
            {onAddChild && (
                <button type="button" title="Agregar submenú" onClick={onAddChild} className="p-1.5 text-pacho-blue hover:text-pacho-blue/70">
                    <Plus size={15} />
                </button>
            )}
            <button type="button" title={item.is_active ? 'Desactivar' : 'Activar'} onClick={onToggleActive} className="p-1.5 text-pacho-navy/50 hover:text-pacho-navy">
                {item.is_active ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
            <button type="button" title="Editar" onClick={onEdit} className="p-1.5 text-pacho-navy/50 hover:text-pacho-navy">
                <Pencil size={15} />
            </button>
            <button type="button" title="Eliminar" onClick={onDelete} className="p-1.5 text-red-500 hover:text-red-700">
                <Trash2 size={15} />
            </button>
        </div>
    </div>
);

export default AdminMenusPage;