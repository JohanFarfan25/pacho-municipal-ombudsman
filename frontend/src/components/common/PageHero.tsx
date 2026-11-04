import React from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  /** Sin `to` el elemento es la página actual y no se enlaza. */
  to?: string;
}

interface PageHeroProps {
  title: string;
  description?: string | null;
  /** Migas intermedias entre «Inicio» y la página actual. */
  breadcrumbs?: BreadcrumbItem[];
}

/**
 * Cabecera común de las páginas públicas: miga de pan, título y descripción
 * sobre fondo institucional. La usan las páginas creadas desde Admin > Páginas
 * (InstitutionalPage) y las páginas fijas del portal (p. ej. PQRSD), para que
 * todas compartan la misma estructura.
 */
export const PageHero: React.FC<PageHeroProps> = ({ title, description, breadcrumbs = [] }) => {
  const trail: BreadcrumbItem[] = [{ label: 'Inicio', to: '/' }, ...breadcrumbs, { label: title }];
  const showDescription = description && description.trim() !== title.trim();

  return (
    <section className="bg-pacho-navy text-white border-t-4 border-pacho-green">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <nav aria-label="Ruta de navegación" className="text-sm text-white/60 mb-3">
          <ol className="flex flex-wrap items-center">
            {trail.map((item, i) => (
              <li key={`${item.label}-${i}`} className="flex items-center">
                {i > 0 && <span className="mx-2" aria-hidden="true">/</span>}
                {item.to && i < trail.length - 1 ? (
                  <Link to={item.to} className="hover:text-white transition-colors">{item.label}</Link>
                ) : (
                  <span aria-current={i === trail.length - 1 ? 'page' : undefined}>{item.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="font-display text-3xl font-semibold">{title}</h1>
        {showDescription && (
          <p className="text-white/70 text-sm mt-3 max-w-3xl">{description}</p>
        )}
      </div>
    </section>
  );
};
