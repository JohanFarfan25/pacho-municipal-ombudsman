import React from 'react';

/**
 * Pie fijo del panel administrativo. Se muestra siempre, en todos los
 * módulos, igual que el AdminSidebar — centralizado aquí por la misma
 * razón: evitar que cada pantalla repita su propio pie y se desactualice.
 */
export const AdminFooter: React.FC = () => {
    return (
        <footer className="shrink-0 bg-pacho-navy text-white/80 border-t border-white/10 px-4 sm:px-8 py-2.5 text-[11px] text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-1">
            <span>
                © {new Date().getFullYear()} Personería Municipal de Pacho, Cundinamarca · Panel Administrativo
            </span>
            <span>
                Uso exclusivo de personal autorizado
            </span>
        </footer>
    );
};