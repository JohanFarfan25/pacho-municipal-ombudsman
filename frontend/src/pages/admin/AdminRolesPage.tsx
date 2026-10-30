import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useConfirm } from '../../context/ConfirmContext';
import { Plus, Pencil, Trash2, X, ShieldCheck, Lock } from 'lucide-react';
import { extractErrorMessage } from '../../utils/apiError';

interface RoleData {
    id: number;
    name: string;
    permissions: string[];
    users_count: number;
    /** Rol protegido (Administrador): no se renombra, no pierde permisos, no se elimina. */
    is_protected?: boolean;
}


const GROUP_LABELS: Record<string, string> = {
    users: 'Usuarios',
    roles: 'Roles',
    pages: 'Páginas',
    sections: 'Secciones',
    media: 'Medios',
    documents: 'Documentos',
    menus: 'Menús',
    categories: 'Categorías',
    pqrsd: 'PQRSD',
    settings: 'Configuración',
    audit: 'Auditoría',
    notifications: 'Notificaciones',
    footer_logos: 'Logos institucionales',
};

const ACTION_LABELS: Record<string, string> = {
    view: 'Ver',
    create: 'Crear',
    edit: 'Editar',
    delete: 'Eliminar',
    manage: 'Gestionar',
    publish: 'Publicar',
    archive: 'Archivar',
    upload: 'Subir',
    update_status: 'Actualizar estado',
};

const actionLabel = (permission: string): string => {
    const action = permission.split('.').slice(1).join('.');
    return ACTION_LABELS[action] ?? action.replace(/_/g, ' ');
};

const AdminRolesPage: React.FC = () => {
    const confirm = useConfirm();
    const [roles, setRoles] = useState<RoleData[]>([]);
    const [permissions, setPermissions] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleData | null>(null);
    const [formName, setFormName] = useState('');
    const [formPermissions, setFormPermissions] = useState<Set<string>>(new Set());
    const [formError, setFormError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    const load = useCallback(async () => {
        setIsLoading(true);
        try {
            const [rolesRes, permsRes] = await Promise.all([
                apiClient.get('/admin/roles'),
                apiClient.get('/admin/permissions'),
            ]);
            setRoles(rolesRes.data.data ?? []);
            setPermissions(permsRes.data.data ?? []);
            setError('');
        } catch {
            setError('No se pudieron cargar los roles y permisos.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { load(); }, [load]);

    const grouped = useMemo(() => {
        const groups: Record<string, string[]> = {};
        permissions.forEach(p => {
            const prefix = p.split('.')[0];
            groups[prefix] = groups[prefix] ? [...groups[prefix], p] : [p];
        });
        return groups;
    }, [permissions]);

    const groupOrder = useMemo(() => Object.keys(grouped), [grouped]);

    const openCreateForm = () => {
        setEditingRole(null);
        setFormName('');
        setFormPermissions(new Set());
        setFormError('');
        setShowForm(true);
    };

    const openEditForm = (role: RoleData) => {
        setEditingRole(role);
        setFormName(role.name);
        // El rol protegido conserva siempre todos los permisos del sistema.
        setFormPermissions(new Set(role.is_protected ? [...permissions, ...role.permissions] : role.permissions));
        setFormError('');
        setShowForm(true);
    };

    const isProtectedForm = !!editingRole?.is_protected;

    const togglePermission = (permission: string) => {
        if (isProtectedForm) return;
        setFormPermissions(prev => {
            const next = new Set(prev);
            if (next.has(permission)) next.delete(permission); else next.add(permission);
            return next;
        });
    };

    const toggleGroup = (group: string, checked: boolean) => {
        if (isProtectedForm) return;
        setFormPermissions(prev => {
            const next = new Set(prev);
            grouped[group].forEach(p => { if (checked) next.add(p); else next.delete(p); });
            return next;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setFormError('');
        const payload = isProtectedForm && editingRole
            ? { name: editingRole.name, permissions: Array.from(new Set([...permissions, ...editingRole.permissions])) }
            : { name: formName, permissions: Array.from(formPermissions) };
        try {
            if (editingRole) {
                await apiClient.put(`/admin/roles/${editingRole.id}`, payload);
            } else {
                await apiClient.post('/admin/roles', payload);
            }
            setShowForm(false);
            await load();
        } catch (err) {
            setFormError(extractErrorMessage(err, 'No se pudo guardar el rol.'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (role: RoleData) => {
        if (role.is_protected) return;
        if (role.users_count > 0) {
            alert(`No se puede eliminar "${role.name}": tiene ${role.users_count} usuario(s) asignado(s). Reasígnalos a otro rol primero.`);
            return;
        }
        const ok = await confirm({
            title: 'Eliminar rol',
            message: `¿Eliminar el rol "${role.name}"? Esta acción no se puede revertir.`,
            confirmLabel: 'Eliminar',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/roles/${role.id}`);
            await load();
        } catch (err) {
            alert(extractErrorMessage(err, 'No se pudo eliminar el rol.'));
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Roles y Permisos</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Define qué puede hacer cada rol dentro del panel administrativo.</p>
                        </div>
                        {!showForm && (
                            <button
                                onClick={openCreateForm}
                                className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                            >
                                <Plus size={16} /> Nuevo rol
                            </button>
                        )}
                    </div>

                    {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">{error}</div>}

                    <div className={showForm ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-start' : ''}>
                        <div className={showForm ? 'order-last lg:order-first' : 'max-w-3xl'}>
                            {isLoading ? (
                                <div className="flex justify-center py-16">
                                    <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {roles.map(role => {
                                        const rolePermissionSet = new Set(role.permissions);
                                        const isBeingEdited = editingRole?.id === role.id;
                                        return (
                                            <div key={role.id} className={`bg-white border rounded-lg p-4 transition-colors ${isBeingEdited ? 'border-pacho-green' : 'border-pacho-navy/10'}`}>
                                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-semibold text-pacho-navy">{role.name}</p>
                                                        {role.is_protected && (
                                                            <span
                                                                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-pacho-green/10 text-pacho-green font-medium"
                                                                title="Rol protegido: conserva siempre todos los permisos y no se puede eliminar"
                                                            >
                                                                <ShieldCheck size={12} aria-hidden="true" /> Protegido
                                                            </span>
                                                        )}
                                                        <span className="text-xs px-2 py-0.5 rounded-full bg-pacho-blue/10 text-pacho-blue font-medium">
                                                            {role.users_count} usuario{role.users_count === 1 ? '' : 's'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3 shrink-0">
                                                        <button onClick={() => openEditForm(role)} className="text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1">
                                                            <Pencil size={13} /> Editar
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(role)}
                                                            disabled={role.is_protected}
                                                            title={
                                                                role.is_protected
                                                                    ? 'El rol protegido no se puede eliminar'
                                                                    : role.users_count > 0 ? 'No se puede eliminar: tiene usuarios asignados' : 'Eliminar rol'
                                                            }
                                                            className={`text-xs font-medium flex items-center gap-1 ${role.is_protected || role.users_count > 0 ? 'text-red-300 cursor-not-allowed' : 'text-red-500 hover:underline'}`}
                                                        >
                                                            <Trash2 size={13} /> Eliminar
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Huella de cobertura: qué módulos alcanza este rol, de un vistazo */}
                                                <div className="flex flex-wrap gap-1.5 mt-3">
                                                    {groupOrder.map(group => {
                                                        const hasAny = grouped[group].some(p => rolePermissionSet.has(p));
                                                        return (
                                                            <span
                                                                key={group}
                                                                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${hasAny ? 'bg-pacho-green/10 text-pacho-green' : 'bg-paper-alt text-pacho-navy/30'
                                                                    }`}
                                                            >
                                                                {GROUP_LABELS[group] ?? group}
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {showForm && (
                            <aside className="order-first lg:order-last lg:sticky lg:top-6">
                                <form onSubmit={handleSubmit} className="bg-white border border-pacho-navy/10 rounded-lg p-6">
                                    <div className="flex items-start justify-between gap-4 mb-5">
                                        <div className="flex-1">
                                            <label htmlFor="role-name" className="block text-xs font-medium text-pacho-navy/60 mb-1">Nombre del rol</label>
                                            <input
                                                id="role-name"
                                                type="text"
                                                required
                                                value={formName}
                                                onChange={e => setFormName(e.target.value)}
                                                readOnly={isProtectedForm}
                                                aria-readonly={isProtectedForm || undefined}
                                                aria-describedby={isProtectedForm ? 'role-protected-note' : undefined}
                                                placeholder="Ej: Auditor"
                                                className="w-full max-w-xs read-only:cursor-not-allowed read-only:text-pacho-navy/70 font-display text-lg font-semibold text-pacho-navy placeholder:text-pacho-navy/30 bg-transparent border-0 border-b-2 border-pacho-navy/15 focus:border-pacho-green focus:outline-none pb-1"
                                            />
                                        </div>
                                        <button type="button" onClick={() => setShowForm(false)} className="text-pacho-navy/40 hover:text-pacho-navy mt-1">
                                            <X size={18} />
                                        </button>
                                    </div>

                                    {isProtectedForm && (
                                        <p id="role-protected-note" className="flex items-start gap-2 bg-paper-alt border border-pacho-navy/10 text-pacho-navy/70 text-xs rounded-md px-3 py-2 mb-4">
                                            <Lock size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                                            El rol Administrador conserva siempre todos los permisos.
                                        </p>
                                    )}

                                    {formError && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-3 py-2 mb-4">{formError}</div>}

                                    <div className="divide-y divide-pacho-navy/10 border-t border-pacho-navy/10">
                                        {groupOrder.map(group => {
                                            const perms = grouped[group];
                                            const selectedCount = perms.filter(p => formPermissions.has(p)).length;
                                            const allChecked = selectedCount === perms.length;
                                            return (
                                                <div key={group} className="py-3.5">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="text-sm font-semibold text-pacho-navy">{GROUP_LABELS[group] ?? group}</span>
                                                        <label className={`flex items-center gap-2 text-xs text-pacho-navy/50 ${isProtectedForm ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                                                            <span>{selectedCount}/{perms.length}</span>
                                                            <input type="checkbox" checked={allChecked} disabled={isProtectedForm} onChange={e => toggleGroup(group, e.target.checked)} />
                                                            Todos
                                                        </label>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2">
                                                        {perms.map(p => {
                                                            const active = formPermissions.has(p);
                                                            return (
                                                                <button
                                                                    key={p}
                                                                    type="button"
                                                                    aria-pressed={active}
                                                                    disabled={isProtectedForm}
                                                                    onClick={() => togglePermission(p)}
                                                                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-80 ${active
                                                                            ? 'bg-pacho-green text-white border-pacho-green'
                                                                            : 'bg-white text-pacho-navy/60 border-pacho-navy/20 hover:border-pacho-navy/40'
                                                                        }`}
                                                                >
                                                                    {actionLabel(p)}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="flex gap-3 justify-end pt-4 mt-1">
                                        <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button type="submit" disabled={isSaving} className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium">
                                            {isSaving ? 'Guardando…' : editingRole ? 'Guardar cambios' : 'Crear rol'}
                                        </button>
                                    </div>
                                </form>
                            </aside>
                        )}
                    </div>
                </main>

                <AdminFooter />
            </div>
        </div>
    );
};

export default AdminRolesPage;