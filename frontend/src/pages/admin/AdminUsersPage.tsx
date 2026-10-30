import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '../../api/client';
import { AdminSidebar } from '../../components/admin/AdminSidebar';
import { AdminFooter } from '../../components/admin/AdminFooter';
import { useConfirm } from '../../context/ConfirmContext';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../../components/common/PasswordInput';
import { PasswordRequirementsChecklist } from '../../components/common/PasswordRequirementsChecklist';
import { isPasswordValid } from '../../utils/passwordPolicy';
import { Plus, Pencil, X } from 'lucide-react';
import { extractErrorMessage } from '../../utils/apiError';

interface UserItem {
    id: number;
    name: string;
    email: string;
    is_active: boolean;
    roles: string[];
    created_at: string;
}

interface RoleOption {
    id: number;
    name: string;
}

const emptyForm = { name: '', email: '', password: '', is_active: true };

const ADMIN_ROLE = 'Administrador';


const AdminUsersPage: React.FC = () => {
    const confirm = useConfirm();
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState<UserItem[]>([]);
    const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
    // GET /admin/roles exige roles.manage: si no se tiene, se listan los
    // usuarios igualmente pero sin permitir reasignar roles.
    const [rolesUnavailable, setRolesUnavailable] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    const [showForm, setShowForm] = useState(false);
    const [editingUser, setEditingUser] = useState<UserItem | null>(null);
    const [formData, setFormData] = useState(emptyForm);
    const [formRoles, setFormRoles] = useState<Set<string>>(new Set());
    const [formError, setFormError] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // Al crear, la contraseña es obligatoria y debe cumplir la política; al
    // editar es opcional (se deja vacía para no cambiarla), pero si se escribe
    // algo también debe cumplirla.
    // Editando la propia cuenta: no se puede quitar el rol Administrador ni
    // desactivarse (el backend también lo bloquea).
    const isEditingSelf = !!editingUser && currentUser?.id === editingUser.id;
    const selfAdminLocked = isEditingSelf && !!editingUser?.roles.includes(ADMIN_ROLE);

    const passwordOk = editingUser ? (!formData.password || isPasswordValid(formData.password)) : isPasswordValid(formData.password);

    const load = useCallback(async () => {
        setIsLoading(true);
        try {
            const [usersRes, rolesRes] = await Promise.allSettled([
                apiClient.get('/admin/users'),
                apiClient.get('/admin/roles'),
            ]);
            if (usersRes.status === 'fulfilled') {
                setUsers(usersRes.value.data.data ?? []);
                setError('');
            } else {
                setError('No se pudieron cargar los usuarios.');
            }
            if (rolesRes.status === 'fulfilled') {
                setRoleOptions(rolesRes.value.data.data ?? []);
                setRolesUnavailable(false);
            } else {
                setRoleOptions([]);
                setRolesUnavailable(true);
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga de datos desde la API
    useEffect(() => { load(); }, [load]);

    const openCreateForm = () => {
        setEditingUser(null);
        setFormData(emptyForm);
        setFormRoles(new Set());
        setFormError('');
        setShowForm(true);
    };

    const openEditForm = (user: UserItem) => {
        setEditingUser(user);
        setFormData({ name: user.name, email: user.email, password: '', is_active: user.is_active });
        setFormRoles(new Set(user.roles));
        setFormError('');
        setShowForm(true);
    };

    const toggleRole = (roleName: string) => {
        if (selfAdminLocked && roleName === ADMIN_ROLE) return;
        setFormRoles(prev => {
            const next = new Set(prev);
            if (next.has(roleName)) next.delete(roleName); else next.add(roleName);
            return next;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!passwordOk) return;
        setIsSaving(true);
        setFormError('');

        const payload: Record<string, unknown> = {
            name: formData.name,
            email: formData.email,
            is_active: formData.is_active,
        };
        // Sin acceso al catálogo de roles no se envían, para no sobrescribir los actuales.
        if (!rolesUnavailable) payload.roles = Array.from(formRoles);
        if (formData.password) payload.password = formData.password;

        try {
            if (editingUser) {
                await apiClient.put(`/admin/users/${editingUser.id}`, payload);
            } else {
                await apiClient.post('/admin/users', payload);
            }
            setShowForm(false);
            await load();
        } catch (err) {
            setFormError(extractErrorMessage(err, 'No se pudo guardar el usuario.'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleActive = async (user: UserItem) => {
        try {
            await apiClient.put(`/admin/users/${user.id}`, { is_active: !user.is_active });
            await load();
        } catch (err) {
            alert(extractErrorMessage(err, 'Error al cambiar estado del usuario.'));
        }
    };

    const handleDelete = async (user: UserItem) => {
        const ok = await confirm({
            title: 'Dar de baja usuario',
            message: `¿Dar de baja (borrado lógico) a "${user.name}"?`,
            confirmLabel: 'Dar de baja',
            variant: 'danger',
        });
        if (!ok) return;
        try {
            await apiClient.delete(`/admin/users/${user.id}`);
            await load();
        } catch (err) {
            alert(extractErrorMessage(err, 'No se pudo eliminar el usuario.'));
        }
    };

    return (
        <div className="h-screen bg-paper flex flex-col lg:flex-row overflow-hidden">
            <AdminSidebar />

            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                <main className="flex-1 min-w-0 overflow-auto p-4 sm:p-8 lg:p-20">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
                        <div>
                            <h1 className="font-display text-2xl font-semibold text-pacho-navy">Funcionarios</h1>
                            <p className="text-sm text-pacho-navy/60 mt-1">Acceso exclusivo para Administrador</p>
                        </div>
                        {!showForm && (
                            <button
                                id="btn-new-user"
                                onClick={openCreateForm}
                                className="bg-pacho-green hover:bg-pacho-green-dark text-white text-sm font-medium px-4 py-2.5 rounded-md transition-colors flex items-center gap-2"
                            >
                                <Plus size={16} /> Nuevo funcionario
                            </button>
                        )}
                    </div>

                    {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">{error}</div>}
                    {rolesUnavailable && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-md px-4 py-3 mb-6 max-w-3xl">
                            La asignación de roles requiere el permiso de gestión de roles (roles.manage). Se muestran los roles actuales de cada usuario, pero no se pueden modificar.
                        </div>
                    )}

                    <div className={showForm ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-start' : ''}>
                        <div className={showForm ? 'order-last lg:order-first' : 'max-w-3xl'}>
                            {isLoading ? (
                                <div className="flex justify-center py-16">
                                    <div className="animate-spin rounded-full h-8 w-8 border-4 border-pacho-green border-t-transparent"></div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {users.map(user => {
                                        const userRoleSet = new Set(user.roles);
                                        const isBeingEdited = editingUser?.id === user.id;
                                        return (
                                            <div key={user.id} className={`bg-white border rounded-lg p-4 transition-colors ${isBeingEdited ? 'border-pacho-green' : 'border-pacho-navy/10'}`}>
                                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="font-semibold text-pacho-navy">{user.name}</p>
                                                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${user.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                                {user.is_active ? 'Activo' : 'Inactivo'}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-pacho-navy/50 mt-0.5 break-all">{user.email}</p>
                                                    </div>
                                                    <div className="flex items-center gap-3 shrink-0">
                                                        <button onClick={() => openEditForm(user)} className="text-pacho-navy hover:underline text-xs font-medium flex items-center gap-1">
                                                            <Pencil size={13} /> Editar
                                                        </button>
                                                        <button
                                                            onClick={() => handleToggleActive(user)}
                                                            disabled={currentUser?.id === user.id}
                                                            title={currentUser?.id === user.id ? 'No puedes desactivar tu propia cuenta' : undefined}
                                                            className="text-pacho-blue hover:underline text-xs font-medium disabled:text-pacho-navy/30 disabled:no-underline disabled:cursor-not-allowed"
                                                        >
                                                            {user.is_active ? 'Desactivar' : 'Activar'}
                                                        </button>
                                                        <button onClick={() => handleDelete(user)} className="text-red-500 hover:underline text-xs font-medium">Dar de baja</button>
                                                    </div>
                                                </div>

                                                {/* Huella de roles: mismo lenguaje visual que en Roles y Permisos */}
                                                <div className="flex flex-wrap gap-1.5 mt-3">
                                                    {rolesUnavailable && user.roles.map(roleName => (
                                                        <span key={roleName} className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-pacho-green/10 text-pacho-green">
                                                            {roleName}
                                                        </span>
                                                    ))}
                                                    {roleOptions.map(role => {
                                                        const hasRole = userRoleSet.has(role.name);
                                                        return (
                                                            <span
                                                                key={role.id}
                                                                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${hasRole ? 'bg-pacho-green/10 text-pacho-green' : 'bg-paper-alt text-pacho-navy/30'
                                                                    }`}
                                                            >
                                                                {role.name}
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
                                        <h2 className="font-display text-lg font-semibold text-pacho-navy">
                                            {editingUser ? `Editar funcionario: ${editingUser.name}` : 'Nuevo funcionario'}
                                        </h2>
                                        <button type="button" onClick={() => setShowForm(false)} className="text-pacho-navy/40 hover:text-pacho-navy">
                                            <X size={18} />
                                        </button>
                                    </div>

                                    {formError && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-3 py-2 mb-4">{formError}</div>}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <label htmlFor="user-name" className="block text-xs font-medium text-pacho-navy/60 mb-1">Nombre completo</label>
                                            <input
                                                id="user-name"
                                                type="text"
                                                required
                                                value={formData.name}
                                                onChange={e => setFormData(f => ({ ...f, name: e.target.value }))}
                                                placeholder="Nombres y apellidos"
                                                className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="user-email" className="block text-xs font-medium text-pacho-navy/60 mb-1">Correo institucional</label>
                                            <input
                                                id="user-email"
                                                type="email"
                                                required
                                                value={formData.email}
                                                onChange={e => setFormData(f => ({ ...f, email: e.target.value }))}
                                                placeholder="usuario@personeria-pacho.gov.co"
                                                className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="user-password" className="block text-xs font-medium text-pacho-navy/60 mb-1">
                                                {editingUser ? 'Nueva contraseña (déjalo vacío para no cambiarla)' : 'Contraseña temporal'}
                                            </label>
                                            <PasswordInput
                                                id="user-password"
                                                required={!editingUser}
                                                minLength={8}
                                                pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}"
                                                title="Mínimo 8 caracteres, con letras, números y al menos una mayúscula"
                                                value={formData.password}
                                                onChange={e => setFormData(f => ({ ...f, password: e.target.value }))}
                                                placeholder="Mínimo 8 caracteres"
                                                className="w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green"
                                            />
                                            {(!editingUser || formData.password.length > 0) && (
                                                <PasswordRequirementsChecklist value={formData.password} />
                                            )}
                                        </div>
                                        <div className="sm:self-end sm:pb-2">
                                            <label className={`flex items-center gap-2 text-sm text-pacho-navy/70 ${isEditingSelf ? 'cursor-not-allowed' : ''}`}>
                                                <input
                                                    type="checkbox"
                                                    checked={formData.is_active}
                                                    disabled={isEditingSelf}
                                                    aria-describedby={isEditingSelf ? 'user-active-self-hint' : undefined}
                                                    onChange={e => setFormData(f => ({ ...f, is_active: e.target.checked }))}
                                                />
                                                Cuenta activa
                                            </label>
                                            {isEditingSelf && (
                                                <p id="user-active-self-hint" className="text-xs text-pacho-navy/50 mt-1">No puedes desactivar tu propia cuenta.</p>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-xs font-medium text-pacho-navy/60 mb-2">Roles asignados</p>
                                        <div className="flex flex-wrap gap-2">
                                            {roleOptions.map(role => {
                                                const active = formRoles.has(role.name);
                                                const locked = selfAdminLocked && role.name === ADMIN_ROLE;
                                                return (
                                                    <button
                                                        key={role.id}
                                                        type="button"
                                                        aria-pressed={active}
                                                        disabled={locked}
                                                        aria-describedby={locked ? 'user-admin-self-hint' : undefined}
                                                        title={locked ? 'No puedes quitarte el rol Administrador' : undefined}
                                                        onClick={() => toggleRole(role.name)}
                                                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-80 ${active
                                                                ? 'bg-pacho-green text-white border-pacho-green'
                                                                : 'bg-white text-pacho-navy/60 border-pacho-navy/20 hover:border-pacho-navy/40'
                                                            }`}
                                                    >
                                                        {role.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {selfAdminLocked && !rolesUnavailable && (
                                            <p id="user-admin-self-hint" className="text-xs text-pacho-navy/50 mt-2">No puedes quitarte el rol Administrador.</p>
                                        )}
                                        {rolesUnavailable && (
                                            <p className="text-xs text-amber-600 mt-2">
                                                No tienes permiso para consultar los roles (roles.manage).{editingUser ? ' Los roles actuales se conservarán.' : ' No podrás crear el funcionario sin asignarle un rol.'}
                                            </p>
                                        )}
                                        {!rolesUnavailable && formRoles.size === 0 && (
                                            <p className="text-xs text-amber-600 mt-2">Selecciona al menos un rol para este funcionario.</p>
                                        )}
                                    </div>

                                    <div className="flex gap-3 justify-end pt-5 mt-4 border-t border-pacho-navy/10">
                                        <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                                        <button
                                            type="submit"
                                            id="btn-create-user"
                                            disabled={isSaving || formRoles.size === 0 || !passwordOk}
                                            className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                                        >
                                            {isSaving ? 'Guardando…' : editingUser ? 'Guardar cambios' : 'Registrar funcionario'}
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

export default AdminUsersPage;