import React from 'react';
import { Outlet } from 'react-router-dom';
import { SkipLink } from '../common/SkipLink';
import { GovCoBar } from '../common/GovCoBar';
import { Header } from '../common/Header';
import { Navbar } from '../common/Navbar';
import { Footer } from '../common/Footer';

export const PublicLayout: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen bg-paper text-ink">
      <SkipLink />
      <GovCoBar />
      <Header />
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
};