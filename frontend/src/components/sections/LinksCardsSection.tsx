import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Search,
  ShieldCheck,
  Users,
  HelpCircle,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface CardItem {
  id: number;
  content_type: string;
  payload: {
    tag?: string;
    icon?: string;
    title?: string;
    description?: string;
    link_url?: string;
    url?: string;
    image_url?: string;
    image_alt_text?: string;
  };
}

interface LinksCardsProps {
  title?: string;
  layout?: '100' | '50_50' | '33_33_33';
  contents: CardItem[];
}

export const LinksCardsSection: React.FC<LinksCardsProps> = ({
  title,
  layout = '33_33_33',
  contents = [],
}) => {
  const getIcon = (name?: string) => {
    switch (name?.toLowerCase()) {
      case 'filetext':
      case 'file-text':
        return <FileText size={22} aria-hidden="true" />;
      case 'search':
        return <Search size={22} aria-hidden="true" />;
      case 'shieldcheck':
      case 'shield-check':
        return <ShieldCheck size={22} aria-hidden="true" />;
      case 'users':
        return <Users size={22} aria-hidden="true" />;
      default:
        return <HelpCircle size={22} aria-hidden="true" />;
    }
  };

  const gridClass =
    layout === '100'
      ? 'grid-cols-1'
      : layout === '50_50'
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section className="py-12 px-4 max-w-7xl mx-auto">
      {title && (
        <div className="mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-pacho-navy">
            {title}
          </h2>
        </div>
      )}

      <div className={`grid gap-5 ${gridClass}`}>
        {contents.map((item) => {
          const payload = item.payload;
          const targetUrl = payload.link_url || payload.url || '#';
          const isExternal = targetUrl.startsWith('http');

          const CardContent = (
            <div className={`record-card h-full overflow-hidden flex flex-col justify-between group`}>
              {payload.image_url && (
                <img src={payload.image_url} alt={payload.image_alt_text || ''} className="w-full h-32 object-cover" />
              )}
              <div className="p-6 space-y-3 flex-1">
                <div className="flex justify-between items-start">
                  <div className="text-pacho-navy">
                    {getIcon(payload.icon)}
                  </div>
                  {payload.tag && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-paper-alt text-pacho-navy/70 rounded">
                      {payload.tag}
                    </span>
                  )}
                </div>

                <h3 className="font-display text-lg font-medium text-pacho-navy group-hover:text-pacho-blue transition-colors">
                  {payload.title}
                </h3>

                {payload.description && (
                  <p className="text-sm text-pacho-navy/70 leading-relaxed">
                    {payload.description}
                  </p>
                )}
              </div>

              <div className="px-6 pb-6 pt-0 flex items-center gap-1 text-xs font-semibold text-pacho-blue group-hover:underline">
                <span>Acceder al trámite</span>
                {isExternal ? <ExternalLink size={14} /> : <ChevronRight size={14} />}
              </div>
            </div>
          );

          if (isExternal) {
            return (
              <a
                key={item.id}
                href={targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="focus:outline-none focus:ring-2 focus:ring-pacho-blue rounded-lg"
              >
                {CardContent}
              </a>
            );
          }

          return (
            <Link
              key={item.id}
              to={targetUrl}
              className="focus:outline-none focus:ring-2 focus:ring-pacho-blue rounded-lg"
            >
              {CardContent}
            </Link>
          );
        })}
      </div>
    </section>
  );
};