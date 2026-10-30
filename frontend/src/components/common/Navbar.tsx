import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Menu as MenuIcon, X, ChevronDown, Lock, Search } from 'lucide-react';
import { SiteSearch } from './SiteSearch';

interface MenuItemChild {
  id: number;
  title: string;
  url: string;
  target?: string;
  order: number;
}

interface MenuItem {
  id: number;
  title: string;
  url: string;
  target?: string;
  order: number;
  children: MenuItemChild[];
}

export const Navbar: React.FC = () => {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/public/menus/main_header')
      .then((res) => {
        if (isMounted && res.data && res.data.items) {
          setItems(res.data.items);
        }
      })
      .catch(() => {
        // Fallback institucional en caso de indisponibilidad temporal de API
        if (isMounted) {
          setItems([
            { id: 1, title: 'Inicio', url: '/', order: 1, children: [] },
            {
              id: 2,
              title: 'Nuestra Entidad',
              url: '/institucional/nuestra-entidad',
              order: 2,
              children: [
                { id: 21, title: 'Misión y Funciones', url: '/institucional/nuestra-entidad', order: 1 },
                { id: 22, title: 'Despacho del Personero', url: '/institucional/nuestra-entidad', order: 2 },
              ],
            },
            {
              id: 3,
              title: 'Transparencia',
              url: '/transparencia',
              order: 3,
              children: [
                { id: 31, title: 'Normatividad y Resoluciones', url: '/normatividad', order: 1 },
                { id: 32, title: 'Información Institucional', url: '/transparencia', order: 2 },
              ],
            },
            {
              id: 4,
              title: 'Atención Ciudadana',
              url: '/pqrsd',
              order: 4,
              children: [
                { id: 41, title: 'Radicar PQRSD en Línea', url: '/pqrsd', order: 1 },
                { id: 42, title: 'Consultar Estado de Radicado', url: '/pqrsd/consulta', order: 2 },
              ],
            },
            { id: 5, title: 'Normativa', url: '/normatividad', order: 5, children: [] },
            { id: 6, title: 'Datos Abiertos', url: '/datos-abiertos', order: 6, children: [] },
          ]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Cerrar menú móvil al cambiar de ruta (ajuste durante el render, sin efecto)
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname);
    setMobileOpen(false);
    setActiveDropdown(null);
  }

  const handleDropdownToggle = (id: number) => {
    setActiveDropdown(activeDropdown === id ? null : id);
  };

  return (
    <nav
      className="bg-pacho-green text-white relative z-40"
      aria-label="Navegación principal del portal institucional"
    >
      <div className="max-w-7xl mx-auto px-4 flex justify-between items-center">
        {/* Botón menú móvil */}
        <div className="flex md:hidden py-3 justify-between w-full items-center">
          <span className="font-medium text-sm">Menú de navegación</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-2 rounded hover:bg-pacho-green-dark focus:outline-none focus:ring-2 focus:ring-pacho-orange"
              aria-label="Buscar en el portal"
            >
              <Search size={22} />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 rounded hover:bg-pacho-green-dark focus:outline-none focus:ring-2 focus:ring-pacho-orange"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {mobileOpen ? <X size={24} /> : <MenuIcon size={24} />}
            </button>
          </div>
        </div>

        {/* Menú Desktop */}
        <ul className="hidden md:flex items-center list-none m-0 p-0 text-sm font-medium">
          {items.map((item) => {
            const hasChildren = item.children && item.children.length > 0;
            const isCurrent = location.pathname === item.url;

            if (!hasChildren) {
              return (
                <li key={item.id} className="relative">
                  <Link
                    to={item.url}
                    className={`block px-3.5 py-3.5 transition-colors hover:bg-pacho-green-dark focus:outline-none focus:ring-2 focus:ring-pacho-orange ${isCurrent ? 'bg-pacho-green-dark font-semibold shadow-[inset_0_-3px_0_0_var(--color-pacho-orange)]' : ''
                      }`}
                  >
                    {item.title}
                  </Link>
                </li>
              );
            }

            const isOpen = activeDropdown === item.id;

            return (
              <li
                key={item.id}
                className="relative"
                onMouseEnter={() => setActiveDropdown(item.id)}
                onMouseLeave={() => setActiveDropdown(null)}
              >
                <button
                  type="button"
                  onClick={() => handleDropdownToggle(item.id)}
                  className="flex items-center gap-1 px-3.5 py-3.5 hover:bg-pacho-green-dark focus:outline-none focus:ring-2 focus:ring-pacho-orange transition-colors"
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                >
                  <span>{item.title}</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {/* Submenú nivel 2 (máxima jerarquía) */}
                {isOpen && (
                  <ul
                    className="absolute top-full left-0 w-64 bg-white text-pacho-navy shadow-lg border-t-2 border-pacho-orange py-2 list-none z-50"
                    role="menu"
                  >
                    {item.children.map((child) => (
                      <li key={child.id} role="none">
                        <Link
                          to={child.url}
                          target={child.target || '_self'}
                          rel={child.target === '_blank' ? 'noopener noreferrer' : undefined}
                          className="block px-4 py-2 text-xs font-medium hover:bg-paper-alt hover:text-pacho-green focus:outline-none focus:bg-paper-alt focus:text-pacho-green"
                          role="menuitem"
                        >
                          {child.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>

        {/* Buscador y Acceso Directo PQRSD Ciudadana Destacada */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="p-2 rounded hover:bg-pacho-green-dark focus:outline-none focus:ring-2 focus:ring-pacho-orange transition-colors"
            aria-label="Buscar en el portal"
            title="Buscar en el portal"
          >
            <Search size={18} />
          </button>
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-pacho-navy/70 hover:bg-pacho-navy-dark/70 text-white/90 hover:text-white transition-colors border border-white/70 font-medium"
          >
            <Lock size={12} className="text-white/90" />
            <span>Acceso administrativo / CMS</span>
          </Link>
        </div>
      </div>

      {searchOpen && <SiteSearch onClose={() => setSearchOpen(false)} />}

      {/* Menú Móvil Desplegable */}
      {mobileOpen && (
        <div className="md:hidden bg-pacho-green-dark border-t border-pacho-green px-4 py-3 space-y-1 max-h-[60vh] overflow-y-auto">
          {items.map((item) => {
            const hasChildren = item.children && item.children.length > 0;
            return (
              <div key={item.id} className="border-b border-white/10 pb-1">
                {!hasChildren ? (
                  <Link
                    to={item.url}
                    className="block py-2 text-sm font-medium hover:text-pacho-orange"
                  >
                    {item.title}
                  </Link>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => handleDropdownToggle(item.id)}
                      className="w-full flex justify-between items-center py-2 text-sm font-medium hover:text-pacho-orange text-left"
                    >
                      <span>{item.title}</span>
                      <ChevronDown
                        size={16}
                        className={`transition-transform ${activeDropdown === item.id ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {activeDropdown === item.id && (
                      <div className="pl-4 pb-2 space-y-1 bg-black/10 rounded p-2">
                        {item.children.map((child) => (
                          <Link
                            key={child.id}
                            to={child.url}
                            className="block py-1.5 text-xs text-white/85 hover:text-pacho-orange"
                          >
                            {child.title}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </nav>
  );
};