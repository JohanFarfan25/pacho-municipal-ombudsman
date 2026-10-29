import React, { useEffect, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  Search,
  Landmark,
  Scale,
  Wallet,
  ClipboardList,
  BarChart3,
  Users,
  Phone,
  FileSearch,
  FileText,
  Globe,
  Handshake,
  ShieldCheck,
  Newspaper,
  Lightbulb,
  ArrowRight,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { SectionRenderer, type SectionData } from '../../components/sections/SectionRenderer';
import { useInstitutionalSettings } from '../../context/InstitutionalSettingsContext';
import { applySettingsTokens } from '../../utils/settingsTokens';

/**
 * Transparencia y Acceso a la Información (Ley 1712 de 2014, Res. 1519 de
 * 2020). El contenido sale de la página "transparencia" del CMS, que crea la
 * migración create_cms_content_tables y se edita en Admin > Páginas:
 *  - summary de la página: texto de introducción del encabezado.
 *  - secciones de texto antes de las tarjetas: recuadro de derechos.
 *  - sección de tarjetas: categorías (icono, título, descripción, etiqueta
 *    normativa y enlace interno o externo).
 *  - secciones de texto después de las tarjetas: nota normativa final.
 *  - cualquier otro tipo de sección se pinta con el diseño estándar.
 * Si la API no responde se muestra el contenido base, igual al de la migración.
 */

const ICONS: Record<string, LucideIcon> = {
  landmark: Landmark,
  scale: Scale,
  wallet: Wallet,
  clipboardlist: ClipboardList,
  barchart3: BarChart3,
  users: Users,
  phone: Phone,
  filesearch: FileSearch,
  filetext: FileText,
  globe: Globe,
  handshake: Handshake,
  shieldcheck: ShieldCheck,
  newspaper: Newspaper,
  search: Search,
};

const iconFor = (name?: string): LucideIcon => ICONS[(name ?? '').toLowerCase().replace(/[-_\s]/g, '')] ?? FileText;

interface TransparencyData {
  title: string;
  summary: string;
  sections: SectionData[];
}

const card = (id: number, icon: string, title: string, description: string, tag: string, link_url?: string) => ({
  id,
  content_type: 'card_link',
  order: id,
  payload: { icon, title, description, tag, link_url },
});

const FALLBACK: TransparencyData = {
  title: 'Transparencia y Acceso a la Información',
  summary:
    'La Personería Municipal de Pacho, Cundinamarca, en cumplimiento de la Ley de Transparencia y del Derecho de Acceso a la Información Pública (Ley 1712 de 2014), publica a continuación las categorías de información de obligatorio acceso por parte de la ciudadanía.',
  sections: [
    {
      id: -1,
      type: 'text_image',
      title: 'Derecho de Acceso a la Información',
      order: 1,
      is_visible: true,
      section_contents: [{
        id: -1,
        content_type: 'text',
        order: 1,
        payload: { body: 'Toda persona tiene derecho a solicitar y recibir información de entidades públicas. Si la información que busca no está disponible aquí, puede radicar una <a href="/pqrsd">solicitud de información (PQRSD)</a> o escribir a <strong>{{correo_contacto}}</strong>. Los tiempos de respuesta son de máximo <strong>10 días hábiles</strong> según el Art. 14 de la Ley 1755 de 2015.' },
      }],
    },
    {
      id: -2,
      type: 'links_cards',
      title: 'Categorías de Transparencia Activa',
      order: 2,
      is_visible: true,
      section_contents: [
        card(1, 'Landmark', 'Estructura Orgánica', 'Organigrama, funciones y dependencias de la Personería Municipal de Pacho.', 'Ley 1712 de 2014, Art. 9 Num. 1'),
        card(2, 'Scale', 'Normativa Aplicable', 'Marco legal que rige la actuación de la Personería: Constitución, leyes, decretos y resoluciones.', 'Ley 1712 de 2014, Art. 9 Num. 4', '/normatividad'),
        card(3, 'Wallet', 'Presupuesto e Información Financiera', 'Presupuesto anual aprobado, ejecución presupuestal e informes financieros.', 'Ley 1712 de 2014, Art. 9 Num. 5'),
        card(4, 'ClipboardList', 'Planes, Programas y Proyectos', 'Plan de Acción Institucional, Plan Anticorrupción y de Atención al Ciudadano (PAAC).', 'Ley 1712 de 2014, Art. 9 Num. 2'),
        card(5, 'BarChart3', 'Informes de Gestión', 'Informes de gestión institucional, informes de auditoría y rendición de cuentas.', 'Ley 1712 de 2014, Art. 9 Num. 5', '/normatividad?type=informe'),
        card(6, 'Users', 'Talento Humano', 'Planta de personal, manual de funciones, convocatorias y contratación.', 'Ley 1712 de 2014, Art. 9 Num. 3'),
        card(7, 'Phone', 'Canales de Atención', 'Dirección física, teléfonos de contacto, correo institucional y horarios de atención.', 'Ley 1712 de 2014, Art. 9 Num. 1'),
        card(8, 'FileSearch', 'Trámites y Servicios (PQRSD)', 'Descripción de trámites, tiempos de respuesta y formulario de radicación ciudadana.', 'Ley 1712 de 2014, Art. 9 Num. 6', '/pqrsd'),
        card(9, 'Globe', 'Datos Abiertos', 'Conjuntos de datos publicados en formato reutilizable en el portal datos.gov.co.', 'Ley 1712 de 2014, Art. 11', '/datos-abiertos'),
        card(10, 'Handshake', 'Contratación', 'Procesos contractuales, contratos suscritos y publicados en el portal SECOP II.', 'Ley 1712 de 2014, Art. 9 Num. 7', 'https://www.colombiacompra.gov.co/'),
        card(11, 'ShieldCheck', 'Control Interno y Disciplinario', 'Informes del Sistema de Control Interno y estadísticas disciplinarias.', 'Ley 1712 de 2014, Res. 1519 de 2020'),
        card(12, 'Newspaper', 'Publicaciones y Comunicados', 'Comunicados oficiales, boletines institucionales y cobertura de medios.', 'Ley 1712 de 2014, Art. 9 Num. 2'),
      ],
    },
    {
      id: -3,
      type: 'text_image',
      title: 'Marco normativo',
      order: 3,
      is_visible: true,
      section_contents: [{
        id: -3,
        content_type: 'text',
        order: 1,
        payload: { body: 'Información publicada en cumplimiento de la <strong>Ley 1712 de 2014</strong>, el <strong>Decreto 1081 de 2015</strong> y la <strong>Resolución MinTIC 1519 de 2020</strong>. Para solicitar información que no esté disponible en esta sección, contáctenos al correo <a href="mailto:{{correo_contacto}}">{{correo_contacto}}</a>.' },
      }],
    },
  ],
};

const sortByOrder = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order);

const TransparencyPage: React.FC = () => {
  const { settings } = useInstitutionalSettings();
  const [data, setData] = useState<TransparencyData>(FALLBACK);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/pages/transparencia')
      .then((res) => {
        const page = res.data?.data;
        if (isMounted && page) {
          setData({ title: page.title, summary: page.summary ?? '', sections: page.sections ?? [] });
        }
      })
      .catch(() => {
        // Página obligatoria: sin API se mantiene el contenido base.
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const html = (body?: string) => ({
    __html: DOMPurify.sanitize(applySettingsTokens(body ?? '', settings, true), { FORBID_TAGS: ['form', 'style'] }),
  });

  const sections = sortByOrder(data.sections.filter((s) => s.is_visible));
  const firstCardsIndex = sections.findIndex((s) => s.type === 'links_cards');

  return (
    <div>
      {/* Hero */}
      <section className="bg-pacho-navy text-white border-t-4 border-pacho-blue">
        <div className="max-w-6xl mx-auto px-4 py-14">
          <div className="flex items-center gap-3 text-white/70 text-sm mb-3">
            <Search size={16} aria-hidden="true" />
            <span>Ley 1712 de 2014 · Transparencia activa obligatoria</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">{data.title}</h1>
          {data.summary && (
            <p className="text-white/75 max-w-2xl text-sm mt-4 leading-relaxed">
              {applySettingsTokens(data.summary, settings)}
            </p>
          )}
        </div>
      </section>

      {sections.map((section, index) => {
        const contents = sortByOrder(section.section_contents ?? []);

        if (section.type === 'links_cards') {
          return (
            <section key={section.id} className="max-w-6xl mx-auto py-10 px-4">
              {section.title && (
                <h2 className="font-display text-xl font-semibold text-pacho-navy mb-6">{section.title}</h2>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {contents.map((item) => {
                  const cat = item.payload ?? {};
                  const Icon = iconFor(cat.icon);
                  const url: string | undefined = cat.link_url || cat.url;
                  const isExternal = !!url && /^https?:\/\//i.test(url);
                  return (
                    <div key={item.id} className="record-card p-6 group">
                      <div className="flex items-start gap-4">
                        <Icon size={22} className="text-pacho-navy shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="flex-1">
                          <h3 className="font-medium text-pacho-navy group-hover:text-pacho-blue transition-colors">{cat.title}</h3>
                          {cat.description && (
                            <p className="text-xs text-pacho-navy/60 mt-1 leading-relaxed">{cat.description}</p>
                          )}
                          {cat.tag && (
                            <span className="inline-block mt-2 text-xs text-pacho-green font-medium">{cat.tag}</span>
                          )}
                          {url && !isExternal && (
                            <div className="mt-3">
                              <a href={url} className="inline-flex items-center gap-1 text-xs text-pacho-blue hover:underline font-medium">
                                Ver información <ArrowRight size={12} />
                              </a>
                            </div>
                          )}
                          {url && isExternal && (
                            <div className="mt-3">
                              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-pacho-blue hover:underline font-medium">
                                Ver en portal externo <ExternalLink size={12} />
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        }

        if (section.type === 'text_image') {
          const bodies = contents.filter((c) => c.payload?.body);

          // Antes de las tarjetas: recuadro de derechos
          if (firstCardsIndex === -1 || index < firstCardsIndex) {
            return (
              <div key={section.id} className="bg-pacho-orange/10 border-l-4 border-pacho-orange mx-4 md:mx-auto max-w-6xl mt-8 rounded-r-md p-4">
                <div className="flex items-start gap-3">
                  <Lightbulb size={20} className="text-pacho-orange shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    {section.title && <p className="text-sm font-semibold text-pacho-navy">{section.title}</p>}
                    {bodies.map((c) => (
                      <div key={c.id} className="cms-content text-xs text-pacho-navy/70 mt-1 leading-relaxed" dangerouslySetInnerHTML={html(c.payload.body)} />
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          // Después de las tarjetas: nota normativa
          return (
            <section key={section.id} className="bg-paper-alt border-t border-pacho-navy/10 py-8 px-4">
              <div className="max-w-6xl mx-auto text-center">
                {bodies.map((c) => (
                  <div key={c.id} className="cms-content text-xs text-pacho-navy/60" dangerouslySetInnerHTML={html(c.payload.body)} />
                ))}
              </div>
            </section>
          );
        }

        return <SectionRenderer key={section.id} sections={[section]} />;
      })}
    </div>
  );
};

export default TransparencyPage;