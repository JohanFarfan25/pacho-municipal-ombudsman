import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Map, Compass, ExternalLink } from 'lucide-react';

interface MenuItemChild {
  id: number;
  title: string;
  url: string;
  target?: string;
}

interface MenuItem {
  id: number;
  title: string;
  url: string;
  children: MenuItemChild[];
}

interface TreeNode {
  id: string;
  title: string;
  url?: string;
  external?: boolean;
  children?: TreeNode[];
}

// Refleja el mismo respaldo institucional usado en la barra de navegación
// principal, para que el mapa del sitio no quede vacío ante una eventual
// indisponibilidad temporal de la API.
const FALLBACK_MENU: MenuItem[] = [
  {
    id: 2,
    title: 'Nuestra Entidad',
    url: '/institucional/nuestra-entidad',
    children: [
      { id: 21, title: 'Misión y Funciones', url: '/institucional/nuestra-entidad' },
      { id: 22, title: 'Despacho del Personero', url: '/institucional/nuestra-entidad' },
    ],
  },
  {
    id: 3,
    title: 'Transparencia',
    url: '/transparencia',
    children: [
      { id: 31, title: 'Normatividad y Resoluciones', url: '/normatividad' },
      { id: 32, title: 'Información Institucional', url: '/transparencia' },
    ],
  },
  {
    id: 4,
    title: 'Atención Ciudadana',
    url: '/pqrsd',
    children: [
      { id: 41, title: 'Radicar PQRSD en Línea', url: '/pqrsd' },
      { id: 42, title: 'Consultar Estado de Radicado', url: '/pqrsd/consulta' },
    ],
  },
  { id: 5, title: 'Normativa', url: '/normatividad', children: [] },
  { id: 6, title: 'Datos Abiertos', url: '/datos-abiertos', children: [] },
];

const EXTERNAL_PORTALS = [
  { title: 'Portal Nacional GOV.CO', url: 'https://www.gov.co' },
  { title: 'Procuraduría General de la Nación', url: 'https://www.procuraduria.gov.co' },
  { title: 'Defensoría del Pueblo', url: 'https://www.defensoria.gov.co' },
];

// Ramas fijas que no dependen del menú administrable: trámites de uso
// frecuente y portales externos, agrupados como secciones propias del árbol.
const buildStaticBranches = (): TreeNode[] => [
  {
    id: 'tramites',
    title: 'Trámites y accesos frecuentes',
    children: [
      { id: 'tramites-pqrsd', title: 'Radicar PQRSD en línea', url: '/pqrsd' },
      { id: 'tramites-consulta', title: 'Consultar estado de un radicado', url: '/pqrsd/consulta' },
      { id: 'tramites-normatividad', title: 'Normatividad y actos administrativos', url: '/normatividad' },
      { id: 'tramites-datos', title: 'Datos abiertos', url: '/datos-abiertos' },
      { id: 'tramites-admin', title: 'Acceso administrativo / CMS', url: '/admin/login' },
    ],
  },
  {
    id: 'portales',
    title: 'Portales del Estado',
    children: EXTERNAL_PORTALS.map((portal, index) => ({
      id: `portal-${index}`,
      title: portal.title,
      url: portal.url,
      external: true,
    })),
  },
];

const buildTree = (items: MenuItem[]): TreeNode[] => {
  const dynamicNodes: TreeNode[] = items.map((item) => ({
    id: `menu-${item.id}`,
    title: item.title,
    url: item.url,
    children: item.children.map((child) => ({
      id: `menu-${item.id}-${child.id}`,
      title: child.title,
      url: child.url,
    })),
  }));

  return [...dynamicNodes, ...buildStaticBranches()];
};

const TreeItem: React.FC<{ node: TreeNode }> = ({ node }) => {
  const hasChildren = !!node.children?.length;

  return (
    <li>
      {node.external ? (
        <a
          href={node.url}
          target="_blank"
          rel="noopener noreferrer"
          className="sitemap-link inline-flex items-center gap-1.5"
        >
          {node.title}
          <ExternalLink size={12} className="text-pacho-navy/30" aria-hidden="true" />
        </a>
      ) : node.url ? (
        <Link to={node.url} className="sitemap-link">
          {node.title}
        </Link>
      ) : (
        <span className="text-pacho-navy/80 font-medium">{node.title}</span>
      )}
      {hasChildren && (
        <ul>
          {node.children!.map((child) => (
            <TreeItem key={child.id} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
};

const SitemapPage: React.FC = () => {
  const [items, setItems] = useState<MenuItem[]>(FALLBACK_MENU);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/menus/main_header')
      .then((res) => {
        if (isMounted && res.data?.items?.length) {
          setItems(res.data.items);
        }
      })
      .catch(() => {
        // Se conserva el respaldo institucional ya definido en el estado
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const tree = buildTree(items);

  return (
    <div>
      {/* Encabezado */}
      <section className="bg-pacho-navy text-white border-t-4 border-pacho-orange">
        <div className="max-w-6xl mx-auto px-4 py-12">
          <nav aria-label="Ruta de navegación" className="text-sm text-white/60 mb-3">
            <Link to="/" className="hover:text-white transition-colors">Inicio</Link>
            <span className="mx-2">/</span>
            <span>Mapa del sitio</span>
          </nav>
          <div className="flex items-center gap-3 mb-3">
            <Map size={28} className="text-pacho-orange" aria-hidden="true" />
            <h1 className="font-display text-3xl sm:text-4xl font-semibold">Mapa del Sitio</h1>
          </div>
          <p className="text-white/75 max-w-2xl text-sm leading-relaxed">
            Consulta la estructura completa del portal institucional de la Personería Municipal de Pacho: secciones, trámites y enlaces de interés organizados en un solo lugar.
          </p>
        </div>
      </section>

      {/* Árbol de navegación */}
      <section className="max-w-4xl mx-auto py-12 px-4">
        <div className="flex items-center gap-2 mb-6">
          <Compass size={18} className="text-pacho-navy/50" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-pacho-navy">Estructura del sitio</h2>
        </div>
        <div className="record-card px-6 py-8 sm:px-10">
          <Link to="/" className="sitemap-root-link">
            Inicio
          </Link>
          <ul className="sitemap-tree">
            {tree.map((node) => (
              <TreeItem key={node.id} node={node} />
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};

export default SitemapPage;