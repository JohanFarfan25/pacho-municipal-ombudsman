import React from 'react';

interface Props {
    title: string;
    subtitle?: string;
    className?: string;
    children: React.ReactNode;
}

/**
 * Contenedor de gráfica: tarjeta plana sin franja de color lateral — con
 * tantas tarjetas en pantalla, una por dominio, la franja de acento
 * cansaba visualmente en vez de ayudar a distinguirlas.
 */
export const ChartPanel: React.FC<Props> = ({ title, subtitle, className = '', children }) => (
    <div className={`bg-white rounded-lg border border-pacho-navy/10 p-5 ${className}`}>
        <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-pacho-navy">{title}</h3>
            {subtitle && <p className="text-xs text-pacho-navy/50 mt-0.5">{subtitle}</p>}
        </div>
        {children}
    </div>
);