import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import { focusRing } from '../components/public/ui';

export default function PublicLayout() {
  const { pathname } = useLocation();

  // Start each page at the top instead of keeping the previous page's scroll position
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-medical-dark text-medical-text">
      <a
        href="#main"
        className={`sr-only z-[60] rounded-lg bg-medical-blue-hover px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 ${focusRing}`}
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
