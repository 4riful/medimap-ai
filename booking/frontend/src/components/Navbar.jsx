import { Menu, X } from 'lucide-react';
import { useContext, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

import config from '../config';
import { AppContext } from '../context/AppContext';
import { NAV_LINKS } from './public/paths';
import { focusRing, primaryButton } from './public/ui';

export default function Navbar() {
  const { token } = useContext(AppContext);
  const { pathname } = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const account = token ? { to: '/dashboard', label: 'My dashboard' } : { to: '/login', label: 'Sign in' };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close the mobile menu after navigating, and on Escape
  useEffect(() => setIsMobileMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const onKey = e => e.key === 'Escape' && setIsMobileMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMobileMenuOpen]);

  const desktopLink = ({ isActive }) =>
    `relative rounded py-1 text-sm font-medium transition-colors ${focusRing}
     after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:rounded-full after:bg-medical-light-blue after:transition-all
     ${isActive ? 'text-medical-light-blue after:w-full' : 'text-medical-text/90 hover:text-medical-text after:w-0 hover:after:w-full'}`;

  const mobileLink = ({ isActive }) =>
    `block rounded-lg px-4 py-3 transition-colors ${focusRing} ${
      isActive ? 'bg-medical-blue/20 text-medical-light-blue' : 'text-medical-text/90 hover:bg-medical-blue/10'
    }`;

  return (
    <>
      <nav
        aria-label="Main"
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          isScrolled || isMobileMenuOpen
            ? 'bg-medical-dark/95 shadow-lg shadow-black/20 backdrop-blur-xl'
            : 'bg-medical-dark/60 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between md:h-20">
            <Link
              to="/"
              className={`rounded bg-gradient-to-r from-medical-blue to-medical-light-blue bg-clip-text text-xl font-bold text-transparent md:text-2xl ${focusRing}`}
            >
              {config.appName}
            </Link>

            <div className="hidden md:flex md:items-center md:gap-8">
              {NAV_LINKS.map(({ to, label, end }) => (
                <NavLink key={to} to={to} end={end} className={desktopLink}>
                  {label}
                </NavLink>
              ))}
              <Link to={account.to} className={`${primaryButton} px-5 py-2 text-sm`}>
                {account.label}
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(open => !open)}
              className={`rounded-lg p-2 transition-colors hover:bg-medical-blue/10 md:hidden ${focusRing}`}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {isMobileMenuOpen ? (
                <X className="h-6 w-6 text-medical-text" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6 text-medical-text" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile menu: `invisible` when closed so its links are not reachable by keyboard */}
      <div
        id="mobile-menu"
        className={`fixed inset-x-0 top-16 z-40 transition-all duration-300 md:hidden ${
          isMobileMenuOpen ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-4 opacity-0'
        }`}
      >
        <div className="border-t border-medical-line/40 bg-medical-dark/95 p-4 shadow-xl backdrop-blur-xl">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={mobileLink}>
                {label}
              </NavLink>
            ))}
            <Link to={account.to} className={`${primaryButton} mt-3 px-4 py-3`}>
              {account.label}
            </Link>
          </div>
        </div>
      </div>

      {/* Spacer for the fixed navbar */}
      <div className="h-16 md:h-20" aria-hidden="true" />
    </>
  );
}
