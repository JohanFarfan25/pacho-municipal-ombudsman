import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { PasswordInput } from '../../components/common/PasswordInput';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import type { ApiError } from '../../utils/apiError';

const AdminLoginPage: React.FC = () => {
    const { settings, logoSrc } = useInstitutionalSettings();
    const navigate = useNavigate();
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const response = await apiClient.post('/auth/login', { email, password });
            const { token, user } = response.data;
            login(token, user);
            navigate('/admin/dashboard');
        } catch (caught) {
            const err = caught as ApiError;
            const message = err.response?.data?.message || 'Credenciales inválidas. Inténtalo de nuevo.';
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-pacho-navy flex items-center justify-center p-4 border-t-4 border-pacho-orange">
            <div className="w-full max-w-md">
                {/* Logo y encabezado */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-md mb-4 p-2.5 border border-white/20">
                        <img src={logoSrc} alt={settings.logo_alt_text} className="w-full h-full object-contain" />
                    </div>
                    <h1 className="font-display text-2xl font-semibold text-white">Personería Municipal</h1>
                    <p className="text-white/80 text-sm mt-1">Pacho, Cundinamarca</p>
                    <p className="text-white/80 text-xs mt-2">Panel de Administración Institucional</p>
                </div>

                {/* Card de login */}
                <div className="bg-white rounded-lg p-8">
                    <h2 className="font-display text-xl font-semibold text-pacho-navy mb-6 text-center">
                        Acceso Funcionarios
                    </h2>

                    {error && (
                        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-md mb-6 text-sm" role="alert">
                            <strong>Error:</strong> {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                        <div className="mb-5">
                            <label htmlFor="admin-email" className="block text-sm font-medium text-pacho-navy/80 mb-1">
                                Correo Institucional
                            </label>
                            <input
                                id="admin-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                autoComplete="username"
                                placeholder="usuario@personeria-pacho.gov.co"
                                className="w-full px-4 py-3 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green focus:border-transparent transition"
                            />
                        </div>

                        <div className="mb-6">
                            <label htmlFor="admin-password" className="block text-sm font-medium text-pacho-navy/80 mb-1">
                                Contraseña
                            </label>
                            <PasswordInput
                                id="admin-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                autoComplete="current-password"
                                placeholder="••••••••"
                                className="w-full px-4 py-3 border border-pacho-navy/20 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-pacho-green focus:border-transparent transition"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            id="btn-admin-login"
                            className="w-full bg-pacho-green hover:bg-pacho-green-dark disabled:bg-gray-400 text-white font-semibold py-3 px-4 rounded-md transition-colors duration-200 flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <>
                                    <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
                                    Verificando…
                                </>
                            ) : (
                                'Ingresar al panel'
                            )}
                        </button>
                    </form>

                    <div className="mt-6 pt-6 border-t border-pacho-navy/10 text-center">
                        <a
                            href="/"
                            className="text-sm text-pacho-blue hover:text-pacho-green transition-colors"
                        >
                            Volver al portal ciudadano
                        </a>
                    </div>
                </div>

                <p className="text-center text-white/80 text-xs mt-6">
                    Sistema protegido · Acceso restringido a funcionarios autorizados
                </p>
            </div>
        </div>
    );
};

export default AdminLoginPage;