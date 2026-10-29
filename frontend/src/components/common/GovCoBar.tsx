import React from 'react';

export const GovCoBar: React.FC = () => {
  return (
    <header className="bg-[#004884] text-white py-1 px-4 text-xs font-semibold select-none border-b border-[#003058]">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <a
          href="https://www.gov.co"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 hover:underline focus:outline-none focus:ring-2 focus:ring-amber-400 rounded px-1"
          aria-label="Ir al portal oficial del Estado Colombiano GOV.CO (abre en ventana nueva)"
        >
          <span className="font-extrabold tracking-wider text-sm">GOV.CO</span>
        </a>
        <span className="hidden sm:inline text-blue-100 font-normal">
          Portal Oficial del Estado Colombiano
        </span>
      </div>
    </header>
  );
};