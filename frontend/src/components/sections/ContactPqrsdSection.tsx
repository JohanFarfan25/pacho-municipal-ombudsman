import React from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, ArrowRight } from 'lucide-react';

interface ContactPqrsdPayload {
  headline?: string;
  subtitle?: string;
  cta_text?: string;
  cta_url?: string;
}

interface ContactPqrsdProps {
  title?: string;
  payload: ContactPqrsdPayload;
}

export const ContactPqrsdSection: React.FC<ContactPqrsdProps> = ({ title, payload }) => {
  const ctaText = payload.cta_text || 'Radicar PQRSD en línea';
  const ctaUrl = payload.cta_url || '/pqrsd';

  return (
    <section className="py-10 px-4 max-w-5xl mx-auto">
      <div className="bg-pacho-green/5 border border-pacho-green/15 rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:justify-between">
        <div className="flex items-start gap-4">
          <MessageSquareText size={28} className="text-pacho-green shrink-0 mt-1" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-semibold text-pacho-navy">
              {payload.headline || title || 'Atención al ciudadano'}
            </h2>
            {payload.subtitle && (
              <p className="text-sm text-pacho-navy/70 mt-1.5 leading-relaxed">{payload.subtitle}</p>
            )}
          </div>
        </div>
        <Link
          to={ctaUrl}
          className="inline-flex items-center justify-center gap-2 bg-pacho-green hover:bg-pacho-green-dark text-white font-semibold px-5 py-2.5 rounded-md transition-colors text-sm shrink-0 focus:outline-none focus:ring-4 focus:ring-pacho-green/30"
        >
          <span>{ctaText}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
};