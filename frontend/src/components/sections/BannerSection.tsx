import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';

interface BannerPayload {
  headline?: string;
  subtitle?: string;
  cta_text?: string;
  cta_url?: string;
  badge?: string;
  text_color?: 'light' | 'dark';
}

interface BannerImage {
  image_url: string;
  alt_text?: string;
  position?: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

interface BannerProps {
  title?: string;
  payload: BannerPayload;
  images?: BannerImage[];
}

const AUTO_ADVANCE_MS = 6000;

export const BannerSection: React.FC<BannerProps> = ({ title, payload, images = [] }) => {
  const { logoSrc } = useInstitutionalSettings();
  const [activeIndex, setActiveIndex] = useState(0);
  const hasImages = images.length > 0;
  const isCarousel = images.length > 1;
  const isDarkText = hasImages && payload.text_color === 'dark';

  useEffect(() => {
    if (!isCarousel) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = setInterval(() => {
      setActiveIndex(i => (i + 1) % images.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [isCarousel, images.length]);

  const goTo = (index: number) => setActiveIndex(((index % images.length) + images.length) % images.length);

  const textToneClass = isDarkText ? 'text-pacho-navy' : 'text-white';
  const mutedToneClass = isDarkText ? 'text-pacho-navy/70' : 'text-white/70';

  const eyebrow = (
    <div className={`flex items-center gap-2 text-xs ${mutedToneClass} mb-2`}>
      <img src={logoSrc} alt="" className="w-5 h-5 object-contain" aria-hidden="true" />
      <span>Ministerio Público · Municipio de Pacho, Cundinamarca</span>
    </div>
  );

  const headline = (
    <h1 className={hasImages
      ? `font-display text-lg sm:text-xl md:text-2xl font-semibold leading-snug ${textToneClass}`
      : 'font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.05] max-w-3xl'
    }>
      {payload.headline || title || 'Personería Municipal de Pacho'}
    </h1>
  );

  const subtitle = payload.subtitle && (
    <p className={hasImages
      ? `mt-1.5 text-xs sm:text-sm leading-relaxed ${isDarkText ? 'text-pacho-navy/80' : 'text-white/85'}`
      : 'mt-5 text-base sm:text-lg text-white/80 max-w-xl leading-relaxed'
    }>
      {payload.subtitle}
    </p>
  );

  const badge = payload.badge && (
    <div className={`mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium ${mutedToneClass} border-l-2 border-pacho-green pl-2`}>
      <ShieldCheck size={12} aria-hidden="true" className="text-pacho-green" />
      <span>{payload.badge}</span>
    </div>
  );

  const cta = payload.cta_text && payload.cta_url && (
    <div className={hasImages ? 'pt-3' : 'pt-8'}>
      <Link
        to={payload.cta_url}
        style={hasImages ? { textShadow: 'none' } : undefined}
        className={`inline-flex items-center gap-2 bg-pacho-orange hover:bg-pacho-orange-dark text-white font-semibold rounded-md transition-colors focus:outline-none focus:ring-4 focus:ring-pacho-orange/40 ${hasImages ? 'px-3.5 py-1.5 text-xs' : 'px-6 py-3 text-sm md:text-base'
          }`}
      >
        <span>{payload.cta_text}</span>
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );

  // Contraste por sombra de texto (sigue el contorno de las letras), no por una
  // caja o degradado detrás — así la foto nunca queda tapada ni se ve "cortada".
  // Se adapta al color elegido: sombra oscura para texto blanco, sombra clara para texto negro.
  const textShadowStyle = hasImages
    ? {
      textShadow: isDarkText
        ? '0 1px 3px rgba(255,255,255,0.9), 0 1px 10px rgba(255,255,255,0.6)'
        : '0 1px 3px rgba(0,0,0,0.85), 0 1px 12px rgba(0,0,0,0.55)',
    }
    : undefined;

  return (
    <section className={`relative bg-pacho-navy text-white border-t-4 border-pacho-orange overflow-hidden ${hasImages ? 'min-h-[360px] sm:min-h-[420px] md:min-h-[480px]' : ''}`}>
      {hasImages && (
        <div className="absolute inset-0">
          {/* Solo la imagen visible se expone a lectores de pantalla, con su texto alternativo. */}
          {images.map((img, idx) => (
            <img
              key={idx}
              src={img.image_url}
              alt={img.alt_text || ''}
              aria-hidden={idx !== activeIndex || !img.alt_text}
              style={{ objectPosition: img.position ?? 'center' }}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${idx === activeIndex ? 'opacity-100' : 'opacity-0'}`}
            />
          ))}
        </div>
      )}

      {hasImages && (
        <div
          className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/45 via-black/15 to-transparent pointer-events-none"
          aria-hidden="true"
        />
      )}

      {hasImages ? (
        <div
          style={textShadowStyle}
          className="absolute bottom-5 left-4 sm:left-6 md:left-8 max-w-[80%] sm:max-w-xs"
        >
          {eyebrow}
          {headline}
          {subtitle}
          {badge}
          {cta}
        </div>
      ) : (
        <div className="relative max-w-5xl mx-auto px-4 py-14 md:py-20">
          {eyebrow}
          {headline}
          {subtitle}
          {badge}
          {cta}
        </div>
      )}

      {isCarousel && (
        <>
          <button
            type="button"
            onClick={() => goTo(activeIndex - 1)}
            aria-label="Imagen anterior"
            className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/25 hover:bg-black/45 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white/70"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => goTo(activeIndex + 1)}
            aria-label="Siguiente imagen"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/25 hover:bg-black/45 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white/70"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <div className="absolute bottom-3 right-4 md:right-6 flex gap-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]" role="tablist" aria-label="Imágenes del banner">
            {images.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Ir a la imagen ${idx + 1} de ${images.length}`}
                onClick={() => goTo(idx)}
                className={`w-2 h-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-white/70 ${idx === activeIndex ? 'bg-white' : 'bg-white/50 hover:bg-white/70'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};