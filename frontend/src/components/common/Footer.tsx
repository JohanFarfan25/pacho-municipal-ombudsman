import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, ExternalLink, Map } from 'lucide-react';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import { SocialLinks } from './SocialLinks';

/** Líneas telefónicas del pie de página; las que no tengan valor no se muestran. */
const PHONE_LINES = [
  { key: 'phone_switchboard', label: 'Teléfono Conmutador' },
  { key: 'phone_mobile', label: 'Teléfono móvil' },
  { key: 'phone_toll_free', label: 'Línea de atención gratuita' },
  { key: 'phone_anticorruption', label: 'Línea anticorrupción' },
] as const;

export const Footer: React.FC = () => {
  const { settings, logoSrc } = useInstitutionalSettings();

  return (
    <footer className="bg-pacho-navy text-white/70 border-t-4 border-pacho-green text-xs">
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Columna 1: Datos de la Entidad */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-md bg-white flex items-center justify-center border border-pacho-orange p-1">
              <img src={logoSrc} alt="" className="w-full h-full object-contain" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-white leading-tight">
                {settings.entity_display_name}
              </h2>
              {settings.entity_nit && (
                <span className="text-[10px] text-white/50 block">NIT: {settings.entity_nit}</span>
              )}
            </div>
          </div>
          {settings.entity_description && (
            <p className="text-white/60 leading-relaxed text-[11px]">
              {settings.entity_description}
            </p>
          )}
          {settings.resolution_badge && (
            <div className="pt-2">
              <span className="inline-block bg-pacho-blue text-white px-2 py-1 rounded text-[10px] font-medium">
                {settings.resolution_badge}
              </span>
            </div>
          )}
          <SocialLinks settings={settings} entityName={settings.entity_display_name} />
        </div>

        {/* Columna 2: Sede y Atención */}
        <div className="space-y-3">
          <h3 className="font-semibold text-white text-sm border-b border-white/15 pb-1">
            Sede y Contacto
          </h3>
          <ul className="space-y-2 list-none p-0 text-white/70">
            <li className="flex items-start gap-2">
              <MapPin size={15} className="text-pacho-orange shrink-0 mt-0.5" aria-hidden="true" />
              <span>{settings.address}</span>
            </li>
            <li className="flex items-start gap-2">
              <Clock size={15} className="text-pacho-orange shrink-0 mt-0.5" aria-hidden="true" />
              <span className="whitespace-pre-line">{settings.office_hours}</span>
            </li>
            {settings.email_contact && (
              <li className="flex items-center gap-2">
                <Mail size={15} className="text-pacho-orange shrink-0" aria-hidden="true" />
                <span>{settings.email_contact}</span>
              </li>
            )}
            {settings.email_notifications && (
              <li className="flex items-center gap-2">
                <Mail size={15} className="text-pacho-orange shrink-0" aria-hidden="true" />
                <span>Notificaciones: {settings.email_notifications}</span>
              </li>
            )}
            {PHONE_LINES.filter(({ key }) => settings[key]).map(({ key, label }) => (
              <li key={key} className="flex items-center gap-2">
                <Phone size={15} className="text-pacho-orange shrink-0" aria-hidden="true" />
                <span>
                  {label}:{' '}
                  <a
                    href={`tel:${settings[key].replace(/[^\d+]/g, '')}`}
                    className="hover:text-pacho-orange transition-colors"
                  >
                    {settings[key]}
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Columna 3: Enlaces de Interés y Transparencia */}
        <div className="space-y-3">
          <h3 className="font-semibold text-white text-sm border-b border-white/15 pb-1">
            Transparencia y legal
          </h3>
          <ul className="space-y-1.5 list-none p-0">
            <li>
              <Link to="/transparencia" className="hover:text-pacho-orange transition-colors">
                Transparencia y Acceso a la Información (Ley 1712)
              </Link>
            </li>
            <li>
              <Link to="/normatividad" className="hover:text-pacho-orange transition-colors">
                Resoluciones y Actos Administrativos
              </Link>
            </li>
            <li>
              <Link to="/pqrsd" className="hover:text-pacho-orange transition-colors">
                Radicación de PQRSD en Línea
              </Link>
            </li>
            <li>
              <Link to="/pqrsd/consulta" className="hover:text-pacho-orange transition-colors">
                Consulta de Radicados Oficiales
              </Link>
            </li>
            <li>
              <Link to="/datos-abiertos" className="hover:text-pacho-orange transition-colors">
                Datos Abiertos (datos.gov.co)
              </Link>
            </li>
            <li className="mt-8">
              <Link
                to="/mapa-del-sitio"
                className="flex items-center gap-2 hover:text-pacho-orange transition-colors"
              >
                <Map
                  size={15}
                  className="text-pacho-orange shrink-0"
                  aria-hidden="true"
                />
                <span>Mapa del sitio</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* Columna 4: Enlaces Externos y Acceso Administrativo */}
        <div className="space-y-3">
          <h3 className="font-semibold text-white text-sm border-b border-white/15 pb-1">
            Portales del Estado
          </h3>
          <ul className="space-y-1.5 list-none p-0">
            <li>
              <a
                href="https://www.gov.co"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-pacho-orange transition-colors"
              >
                Portal Nacional GOV.CO <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a
                href="https://www.procuraduria.gov.co"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-pacho-orange transition-colors"
              >
                Procuraduría General de la Nación <ExternalLink size={12} />
              </a>
            </li>
            <li>
              <a
                href="https://www.defensoria.gov.co"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-pacho-orange transition-colors"
              >
                Defensoría del Pueblo <ExternalLink size={12} />
              </a>
            </li>
          </ul>

          {/* Reloj hora legal Republica de Colombia */}
          <div className="pt-2 border-t border-white/10 w-full">
            <iframe src="https://horalegalnueva.inm.gov.co/inm/" width="340px" height="85px" scrolling="no"></iframe>
          </div>
        </div>
      </div>

      {/* Barra Inferior de Copyright y Accesibilidad */}
      <div className="bg-pacho-navy-dark border-t border-white/10 py-4 px-4 text-center text-[11px]">
        <div className="text-white/70 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <span >
            © {new Date().getFullYear()} {settings.entity_name}. Todos los derechos reservados.
          </span>
          <span>
            {settings.compliance_text}
          </span>
        </div>
      </div>
    </footer >
  );
};