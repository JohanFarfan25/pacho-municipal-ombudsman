import React from 'react';
import { Link } from 'react-router-dom';
import { AccessibilityBar } from './AccessibilityBar';
import { MapPin, Mail } from 'lucide-react';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';


export const Header: React.FC = () => {
  const { settings, logoSrc } = useInstitutionalSettings();

  return (
    <div className="bg-white border-b border-pacho-navy/10 py-4 px-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Identidad Institucional */}
        <Link
          to="/"
          className="flex items-center gap-3.5 group focus:outline-none focus:ring-2 focus:ring-pacho-blue rounded-md p-1"
          aria-label={`Ir a la página principal de la ${settings.entity_display_name}`}
        >
          {/* Escudo Oficial del Municipio de Pacho */}
          <div className="w-14 h-14 bg-white rounded-md flex items-center justify-center border border-pacho-navy/15 shrink-0 p-1.5">
            <img src={logoSrc} alt="" className="w-full h-full object-contain" aria-hidden="true" />
          </div>

          <div>
            <span className="text-[11px] text-pacho-navy/60 font-medium block">
              República de Colombia · Cundinamarca
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-pacho-navy leading-tight group-hover:text-pacho-blue transition-colors">
              {settings.entity_display_name}
            </h1>
            <p className="text-xs text-pacho-navy/70">
              {settings.entity_tagline}
            </p>
          </div>
        </Link>

        {/* Contacto Rápido y Accesibilidad */}
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="hidden lg:flex flex-col text-right text-xs text-pacho-navy/70 space-y-0.5">
            {settings.address && (
              <span className="flex items-center justify-end gap-1.5">
                <MapPin size={13} className="text-pacho-green" aria-hidden="true" />
                {settings.address}
              </span>
            )}
            {settings.email_contact && (
              <span className="flex items-center justify-end gap-1.5">
                <Mail size={13} className="text-pacho-green" aria-hidden="true" />
                {settings.email_contact}
              </span>
            )}
          </div>

          <AccessibilityBar />
        </div>
      </div>
    </div>
  );
};