import React, { useState } from 'react';
import { apiClient } from '../../api/client';
import { PasswordInput } from '../common/PasswordInput';
import { PasswordRequirementsChecklist } from '../common/PasswordRequirementsChecklist';
import { isPasswordValid } from '../../utils/passwordPolicy';
import { KeyRound, X } from 'lucide-react';
import type { ApiError } from '../../utils/apiError';

interface Props {
    onClose: () => void;
}

const inputClass = 'w-full px-3 py-2 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green';

/**
 * Autoservicio de contraseña: el usuario autenticado solo puede cambiar la
 * suya (exige la contraseña actual), nunca la de otro funcionario — para
 * eso está Admin > Funcionarios, que requiere el permiso users.manage.
 */
export const ChangePasswordModal: React.FC<Props> = ({ onClose }) => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const passwordsMatch = password.length > 0 && password === passwordConfirmation;
    const canSubmit = currentPassword.length > 0 && isPasswordValid(password) && passwordsMatch;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmit) return;
        setIsSaving(true);
        setError('');
        try {
            await apiClient.put('/auth/password', {
                current_password: currentPassword,
                password,
                password_confirmation: passwordConfirmation,
            });
            setSuccess(true);
        } catch (caught) {
            const err = caught as ApiError;
            setError(err.response?.data?.message ?? 'No se pudo actualizar la contraseña.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true">
            <div className="bg-white rounded-lg shadow-lg w-full max-w-sm max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-pacho-navy/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <KeyRound size={18} className="text-pacho-navy/60" aria-hidden="true" />
                        <h2 className="font-display text-lg font-semibold text-pacho-navy">Cambiar mi contraseña</h2>
                    </div>
                    <button type="button" onClick={onClose} className="text-pacho-navy/40 hover:text-pacho-navy">
                        <X size={18} />
                    </button>
                </div>

                {success ? (
                    <div className="p-6 space-y-4">
                        <p className="text-sm text-pacho-navy/70">
                            Tu contraseña se actualizó exitosamente. Por seguridad, cerramos tus demás sesiones activas.
                        </p>
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-full px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark text-white rounded-md font-medium"
                        >
                            Listo
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-md px-3 py-2">{error}</div>}

                        <div>
                            <label htmlFor="current-password" className="block text-xs font-medium text-pacho-navy/60 mb-1">Contraseña actual</label>
                            <PasswordInput
                                id="current-password"
                                required
                                autoComplete="current-password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label htmlFor="new-password" className="block text-xs font-medium text-pacho-navy/60 mb-1">Nueva contraseña</label>
                            <PasswordInput
                                id="new-password"
                                required
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className={inputClass}
                            />
                            <PasswordRequirementsChecklist value={password} />
                        </div>

                        <div>
                            <label htmlFor="new-password-confirmation" className="block text-xs font-medium text-pacho-navy/60 mb-1">Confirmar nueva contraseña</label>
                            <PasswordInput
                                id="new-password-confirmation"
                                required
                                autoComplete="new-password"
                                value={passwordConfirmation}
                                onChange={(e) => setPasswordConfirmation(e.target.value)}
                                className={inputClass}
                            />
                            {passwordConfirmation.length > 0 && !passwordsMatch && (
                                <p className="text-xs text-red-600 mt-1">Las contraseñas no coinciden.</p>
                            )}
                        </div>

                        <div className="flex gap-3 justify-end pt-2">
                            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-pacho-navy/70 border border-pacho-navy/20 rounded-md hover:bg-paper-alt">Cancelar</button>
                            <button
                                type="submit"
                                disabled={!canSubmit || isSaving}
                                className="px-4 py-2 text-sm bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-300 text-white rounded-md font-medium"
                            >
                                {isSaving ? 'Guardando…' : 'Actualizar contraseña'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};