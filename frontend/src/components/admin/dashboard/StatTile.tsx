import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface Props {
    title: string;
    value: number | string;
    icon: LucideIcon;
    subtitle?: string;
}

/** Cifra sola, sin gráfica — para totales de un solo valor donde un gráfico no añadiría lectura (ej. categorías totales). */
export const StatTile: React.FC<Props> = ({ title, value, icon: Icon, subtitle }) => {
    if (value === 0) return null;

    return (
        <div className="bg-white rounded-lg border border-pacho-navy/10 p-5 flex items-center gap-4">
            <Icon size={24} className="text-pacho-navy shrink-0" aria-hidden="true" />
            <div className="min-w-0">
                <p className="text-xs text-pacho-navy/60 font-medium truncate">{title}</p>
                <p className="font-display text-2xl font-semibold text-pacho-navy">{value}</p>
                {subtitle && <p className="text-xs text-pacho-navy/40 mt-0.5 truncate">{subtitle}</p>}
            </div>
        </div>
    );
};