import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface LogoItem {
  id: number;
  content_type: string;
  payload: {
    title?: string;
    link_url?: string;
    image_url?: string;
  };
}

interface LogosCarouselProps {
  title?: string;
  contents: LogoItem[];
}

// Cuánto se desplaza el riel por cada clic en las flechas, en píxeles.
// Coincide con el ancho de una tarjeta (9rem) más su separación (gap-6).
const SCROLL_STEP = 168;

// Mismo intervalo de avance automático que usa el banner principal.
const AUTO_ADVANCE_MS = 6000;

/**
 * Tira de logos/entidades enlazadas, en una sola fila. Si los elementos no
 * caben a lo ancho del contenedor se vuelve un carrusel desplazable con
 * flechas; si caben todos, las flechas no se muestran.
 */
export const LogosCarouselSection: React.FC<LogosCarouselProps> = ({ title, contents = [] }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const items = contents.filter((item) => item.payload?.image_url);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScroll(el.scrollWidth > el.clientWidth + 4);
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [items.length]);

  const scrollByStep = (direction: -1 | 1) => {
    trackRef.current?.scrollBy({ left: direction * SCROLL_STEP, behavior: 'smooth' });
  };

  // Avanza solo, igual que el banner principal: si no queda espacio para
  // seguir, vuelve al inicio en vez de detenerse.
  useEffect(() => {
    if (!canScroll) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = setInterval(() => {
      const el = trackRef.current;
      if (!el) return;
      const nearEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      if (nearEnd) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: SCROLL_STEP, behavior: 'smooth' });
      }
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [canScroll]);

  if (items.length === 0) return null;

  return (
    <section className="py-10 px-4 max-w-7xl mx-auto">
      {title && (
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-pacho-navy mb-6">
          {title}
        </h2>
      )}

      <div className="relative">
        {canScroll && !atStart && (
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label="Ver logos anteriores"
            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 z-10 w-11 h-11 rounded-full bg-pacho-navy/75 hover:bg-pacho-navy text-white flex items-center justify-center shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        )}

        <div
          ref={trackRef}
          onScroll={updateScrollState}
          className="flex items-start gap-6 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const payload = item.payload;
            const isExternal = (payload.link_url ?? '').startsWith('http');

            const logo = (
              <div className="shrink-0 w-36 flex flex-col items-center gap-2 group">
                <div className="w-36 h-36 rounded-lg border border-pacho-navy/15 bg-white shadow-sm flex items-center justify-center p-4 transition-all group-hover:border-pacho-blue group-hover:shadow-md">
                  <img
                    src={payload.image_url}
                    alt={payload.title ?? ''}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                {payload.title && (
                  <span className="text-xs text-center text-pacho-navy/70 leading-tight line-clamp-2">
                    {payload.title}
                  </span>
                )}
              </div>
            );

            if (!payload.link_url) {
              return <div key={item.id}>{logo}</div>;
            }

            if (isExternal) {
              return (
                <a
                  key={item.id}
                  href={payload.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md focus:outline-none focus:ring-2 focus:ring-pacho-blue"
                >
                  {logo}
                </a>
              );
            }

            return (
              <Link
                key={item.id}
                to={payload.link_url}
                className="rounded-md focus:outline-none focus:ring-2 focus:ring-pacho-blue"
              >
                {logo}
              </Link>
            );
          })}
        </div>

        {canScroll && !atEnd && (
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label="Ver logos siguientes"
            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-10 w-11 h-11 rounded-full bg-pacho-navy/75 hover:bg-pacho-navy text-white flex items-center justify-center shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
};