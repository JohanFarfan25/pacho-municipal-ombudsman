import React from 'react';
import { Check } from 'lucide-react';
import { PASSWORD_REQUIREMENTS } from '../../utils/passwordPolicy';

interface Props {
    value: string;
}

/**
 * Checklist en vivo de la política de contraseñas, reutilizada en todo
 * formulario que pida una nueva contraseña (alta/edición de funcionario,
 * cambio de la propia contraseña) para que quede claro qué falta mientras
 * se escribe, en vez de enterarse solo al enviar el formulario.
 */
export const PasswordRequirementsChecklist: React.FC<Props> = ({ value }) => (
    <ul className="list-none p-0 mt-2 space-y-1">
        {PASSWORD_REQUIREMENTS.map((r) => {
            const met = r.test(value);
            return (
                <li key={r.label} className={`flex items-center gap-1.5 text-xs ${met ? 'text-pacho-green' : 'text-pacho-navy/40'}`}>
                    <Check size={12} className={met ? 'opacity-100' : 'opacity-30'} aria-hidden="true" />
                    {r.label}
                </li>
            );
        })}
    </ul>
);