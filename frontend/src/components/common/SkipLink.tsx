import React from 'react';

export const SkipLink: React.FC = () => {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-pacho-orange focus:text-white focus:font-semibold focus:rounded-md focus:outline-none focus:ring-4 focus:ring-pacho-blue/40"
    >
      Saltar al contenido principal
    </a>
  );
};