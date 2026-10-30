import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * Campo de contraseña con ícono para mostrar/ocultar el texto, reutilizado
 * en todo formulario que pida una contraseña (login, alta/edición de
 * funcionarios, cambio de la propia contraseña) para no repetir el mismo
 * botón y estado en cada uno.
 */
export const PasswordInput: React.FC<Props> = ({ className = '', ...props }) => {
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative">
            <input
                {...props}
                type={visible ? 'text' : 'password'}
                className={`${className} pr-10`}
            />
            <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-pacho-navy/50 hover:text-pacho-navy focus:outline-none focus:ring-2 focus:ring-pacho-green rounded-r-md transition-colors"
                aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={visible}
                title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
                {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
        </div>
    );
};