import React from 'react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { Eye, Type } from 'lucide-react';

export const AccessibilityBar: React.FC = () => {
  const {
    highContrast,
    toggleHighContrast,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
  } = useAccessibility();

  return (
    <div
      className="flex items-center gap-1 bg-paper-alt p-1 rounded-md border border-pacho-navy/15 text-xs text-pacho-navy"
      role="toolbar"
      aria-label="Herramientas de accesibilidad web"
    >
      <button
        type="button"
        onClick={toggleHighContrast}
        className={`flex items-center gap-1 px-2 py-1 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue ${
          highContrast
            ? 'bg-pacho-orange text-white font-semibold'
            : 'hover:bg-white'
        }`}
        aria-pressed={highContrast}
        title="Alternar modo de alto contraste (WCAG 2.1 AA)"
      >
        <Eye size={14} aria-hidden="true" />
        <span className="hidden sm:inline">Contraste</span>
      </button>

      <div className="h-4 w-px bg-pacho-navy/20 mx-1" aria-hidden="true" />

      <button
        type="button"
        onClick={decreaseFontSize}
        className="px-2 py-1 rounded hover:bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue font-medium"
        title="Disminuir tamaño de letra"
        aria-label="Disminuir tamaño de letra"
      >
        -A
      </button>

      <button
        type="button"
        onClick={resetFontSize}
        className="px-2 py-1 rounded hover:bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue font-bold"
        title="Restablecer tamaño de letra normal"
        aria-label="Restablecer tamaño de letra normal"
      >
        <Type size={13} className="inline mr-0.5" aria-hidden="true" />
        A
      </button>

      <button
        type="button"
        onClick={increaseFontSize}
        className="px-2 py-1 rounded hover:bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-pacho-blue font-bold text-sm"
        title="Aumentar tamaño de letra"
        aria-label="Aumentar tamaño de letra"
      >
        +A
      </button>
    </div>
  );
};