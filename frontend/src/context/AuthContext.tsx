
/**
 * Contexto global de autenticación y autorización de la aplicación institucional.
 *
 * Centraliza la gestión de la sesión del usuario, la persistencia local
 * de sus credenciales, la recuperación de la sesión existente y la consulta
 * de roles y permisos efectivos.
 *
 * Se integra con el cliente HTTP centralizado para validar la sesión
 * mediante el backend y sincronizar los datos del usuario autenticado.
 * También escucha el evento `auth:unauthorized` para actualizar el estado
 * local cuando una solicitud HTTP informa que la sesión no está autorizada.
 *
 * @author Johan Alexander Farfán Sierra
 * @email johanfarfan25@gmail.com
 * @since 2026
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';

/**
 * Representa la información del usuario autenticado que consume el frontend.
 *
 * Incluye los datos básicos de identificación, el estado de la cuenta,
 * los roles asignados y los permisos efectivos entregados por el backend.
 *
 * @interface User
 */
export interface User {
    /** Identificador único del usuario. */
    id: number;

    /** Nombre del usuario. */
    name: string;

    /** Correo electrónico del usuario. */
    email: string;

    /** Indica si la cuenta del usuario está activa. */
    is_active: boolean;

    /** Roles asignados al usuario. */
    roles: string[];

    /** Permisos efectivos disponibles para el usuario. */
    permissions: string[];
}

/**
 * Contrato de estado y operaciones expuestos por AuthContext.
 *
 * Define la información de sesión disponible para los componentes
 * consumidores y las operaciones para iniciar sesión, cerrar sesión
 * y consultar roles y permisos.
 *
 * @interface AuthContextType
 */
interface AuthContextType {
    /** Usuario autenticado; null cuando no existe una sesión activa. */
    user: User | null;

    /** Token de autenticación; null cuando no existe un token activo. */
    token: string | null;

    /** Indica si existen un token y un usuario en el estado de la aplicación. */
    isAuthenticated: boolean;

    /** Indica si la inicialización y recuperación de la sesión está en curso. */
    isLoading: boolean;

    /**
     * Establece la sesión local con el token y los datos del usuario.
     *
     * @param token Token de autenticación recibido del backend.
     * @param user Información del usuario autenticado.
     */
    login: (token: string, user: User) => void;

    /**
     * Solicita el cierre de sesión al backend cuando existe un token
     * y limpia las credenciales y el estado local.
     *
     * @returns Promesa que finaliza cuando termina el proceso de cierre.
     */
    logout: () => Promise<void>;

    /**
     * Comprueba si el usuario actual tiene asignado un rol determinado.
     *
     * @param role Nombre del rol que se desea consultar.
     * @returns true si el usuario tiene el rol; false en caso contrario.
     */
    hasRole: (role: string) => boolean;

    /**
     * Comprueba si el usuario actual tiene un permiso determinado.
     *
     * @param permission Identificador del permiso que se desea consultar.
     * @returns true si el usuario tiene el permiso; false en caso contrario.
     */
    hasPermission: (permission: string) => boolean;
}

/**
 * Contexto de React para compartir el estado de autenticación.
 *
 * Se inicializa como undefined para detectar el uso del hook consumidor
 * fuera de AuthProvider.
 *
 * @constant
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Lee la sesión guardada en localStorage.
 *
 * Si falta el token o el usuario, o los datos del usuario están corruptos,
 * descarta las credenciales locales y devuelve null.
 *
 * @returns Token y usuario almacenados, o null si no hay sesión válida.
 */
const readStoredSession = (): { token: string; user: User } | null => {
    const storedToken = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('auth_user');
    if (!storedToken || !storedUser) return null;

    try {
        return { token: storedToken, user: JSON.parse(storedUser) };
    } catch {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        return null;
    }
};

/**
 * Proveedor global de autenticación.
 *
 * Gestiona la inicialización de la sesión, la recuperación de credenciales
 * almacenadas, la actualización de los datos del usuario desde el backend,
 * el inicio y cierre de sesión y las consultas de roles y permisos.
 *
 * Los componentes descendientes acceden a estas capacidades mediante
 * AuthContext.Provider.
 *
 * @component
 * @param props Propiedades del componente proveedor.
 * @param props.children Componentes descendientes que tendrán acceso al contexto.
 * @returns Proveedor del contexto de autenticación.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    /** Sesión almacenada en el navegador, leída una sola vez al montar el proveedor. */
    const [storedSession] = useState(readStoredSession);

    /** Usuario autenticado en el estado de la aplicación. */
    const [user, setUser] = useState<User | null>(storedSession?.user ?? null);

    /** Token de autenticación en el estado de la aplicación. */
    const [token, setToken] = useState<string | null>(storedSession?.token ?? null);

    /**
     * Estado de carga durante la recuperación de la sesión. Sin sesión
     * almacenada no hay nada que validar contra el backend.
     */
    const [isLoading, setIsLoading] = useState<boolean>(storedSession !== null);

    /**
     * Inicializa la sesión a partir de las credenciales almacenadas.
     *
     * Si no hay sesión almacenada no hace nada (el estado inicial ya la
     * refleja). Si existe, consulta `/auth/me` para obtener la información
     * actual del usuario desde el backend.
     *
     * Si la consulta tiene éxito, actualiza el usuario en memoria y en
     * localStorage. Si falla, limpia la sesión local. El estado de carga
     * finaliza cuando concluye el proceso de recuperación.
     */
    useEffect(() => {
        if (!storedSession) return;

        // Los roles/permisos del usuario se guardaron en el navegador al iniciar
        // sesión; si un administrador los cambia después (ej. nuevo módulo),
        // la sesión abierta quedaría con la versión vieja hasta el próximo login.
        // Se refrescan aquí para que los cambios de acceso se reflejen sin recargar.
        apiClient
            .get('/auth/me')
            .then((res) => {
                const freshUser = res.data.user;
                setUser(freshUser);
                localStorage.setItem('auth_user', JSON.stringify(freshUser));
            })
            .catch(() => {
                // Token inválido o expirado: cerrar la sesión local.
                setToken(null);
                setUser(null);
                localStorage.removeItem('auth_token');
                localStorage.removeItem('auth_user');
            })
            .finally(() => setIsLoading(false));
    }, [storedSession]);

    /**
     * Registra el listener para los eventos de sesión no autorizada.
     *
     * Cuando el cliente HTTP emite `auth:unauthorized`, limpia el usuario
     * y el token del estado en memoria. Al desmontarse el proveedor,
     * elimina el listener para evitar mantener una suscripción innecesaria.
     */
    useEffect(() => {
        // El interceptor de apiClient emite 'auth:unauthorized' ante un 401 (token
        // expirado o revocado): se limpia el estado para que ProtectedRoute redirija.
        const handleUnauthorized = () => {
            setToken(null);
            setUser(null);
        };
        window.addEventListener('auth:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
    }, []);

    /**
     * Establece una sesión autenticada en el estado y en el almacenamiento local.
     *
     * Actualiza el token y los datos del usuario en React y persiste ambos
     * valores en localStorage para permitir la recuperación posterior de la sesión.
     *
     * @param newToken Token de autenticación recibido del backend.
     * @param newUser Datos del usuario autenticado.
     * @returns void
     */
    const login = (newToken: string, newUser: User) => {
        setToken(newToken);
        setUser(newUser);
        localStorage.setItem('auth_token', newToken);
        localStorage.setItem('auth_user', JSON.stringify(newUser));
    };

    /**
     * Cierra la sesión del usuario.
     *
     * Si existe un token, intenta notificar al backend mediante
     * `POST /auth/logout`. Independientemente del resultado de la solicitud,
     * limpia el estado de autenticación y elimina las credenciales locales.
     *
     * @returns Promesa que se resuelve cuando finaliza la limpieza local.
     */
    const logout = async () => {
        try {
            if (token) {
                await apiClient.post('/auth/logout');
            }
        } catch {
            // Ignorar errores si el token ya expiró
        } finally {
            setToken(null);
            setUser(null);
            localStorage.removeItem('auth_token');
            localStorage.removeItem('auth_user');
        }
    };

    /**
     * Comprueba si el usuario actual tiene asignado un rol.
     *
     * La consulta se realiza sobre los roles presentes en el estado
     * del usuario autenticado.
     *
     * @param role Nombre del rol que se desea consultar.
     * @returns true si el rol está asignado; false si no existe usuario,
     * no hay roles disponibles o el rol no está asignado.
     */
    const hasRole = (role: string): boolean => {
        if (!user || !user.roles) return false;
        return user.roles.includes(role);
    };

    /**
     * Comprueba si el usuario actual tiene un permiso efectivo.
     *
     * La consulta utiliza el conjunto de permisos proporcionado por el backend,
     * sin depender de nombres de roles específicos. Esto permite que la
     * comprobación siga funcionando cuando los roles se administran o renombran.
     *
     * @param permission Identificador del permiso que se desea consultar.
     * @returns true si el permiso está presente; false en caso contrario.
     */
    const hasPermission = (permission: string): boolean => {
        if (!user || !user.permissions) return false;
        // El backend ya entrega en `permissions` el conjunto completo de permisos
        // efectivos del usuario (getAllPermissions()), incluyendo los de un rol con
        // acceso total. No se asume ningún nombre de rol especial aquí: los roles son
        // administrables desde /admin/roles y su nombre puede cambiar.
        return user.permissions.includes(permission);
    };

    /**
     * Proporciona el estado y las operaciones de autenticación a los componentes
     * descendientes del proveedor.
     *
     * `isAuthenticated` se calcula a partir de la presencia simultánea del token
     * y del usuario en el estado de React.
     */
    return (
        <AuthContext.Provider
            value={{
                user,
                token,
                isAuthenticated: !!token && !!user,
                isLoading,
                login,
                logout,
                hasRole,
                hasPermission,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

/**
 * Hook para consumir el contexto de autenticación.
 *
 * Permite acceder al usuario, token, estado de carga, estado de autenticación
 * y operaciones de sesión, así como consultar los roles y permisos disponibles.
 *
 * Debe utilizarse dentro de un componente descendiente de AuthProvider.
 *
 * @returns Estado y operaciones definidos en AuthContextType.
 * @throws {Error} Cuando se utiliza fuera de AuthProvider.
 */
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
    }
    return context;
};
