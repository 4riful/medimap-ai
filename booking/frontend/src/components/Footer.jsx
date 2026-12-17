import { Link } from 'react-router-dom';

import config from '../config';
import { NAV_LINKS } from './public/paths';
import { container, focusRing } from './public/ui';

const ACCOUNT_LINKS = [
  { to: '/login', label: 'Sign in' },
  { to: '/register', label: 'Create an account' },
  { to: '/dashboard/book', label: 'Book an appointment' },
];

const linkClass = `rounded text-medical-muted transition-colors hover:text-medical-text ${focusRing}`;

export default function Footer() {
  const contact = [config.supportEmail, config.supportPhone].filter(Boolean);

  return (
    <footer className="border-t border-medical-line/40 bg-medical-deep pb-8 pt-12 text-medical-text">
      <div className={`${container} grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-4`}>
        <div className="md:col-span-2">
          <p className="text-2xl font-bold">{config.appName}</p>
          <p className="mt-2 max-w-sm text-sm text-medical-muted">
            Describe your symptoms, find the right department and book a doctor.
          </p>
          {contact.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm">
              {config.supportEmail && (
                <li>
                  <a href={`mailto:${config.supportEmail}`} className={linkClass}>
                    {config.supportEmail}
                  </a>
                </li>
              )}
              {config.supportPhone && <li className="text-medical-muted">{config.supportPhone}</li>}
            </ul>
          )}
        </div>

        <nav aria-labelledby="footer-explore">
          <h2 id="footer-explore" className="mb-3 font-semibold">
            Explore
          </h2>
          <ul className="space-y-2 text-sm">
            {NAV_LINKS.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="footer-account">
          <h2 id="footer-account" className="mb-3 font-semibold">
            Account
          </h2>
          <ul className="space-y-2 text-sm">
            {ACCOUNT_LINKS.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className={`${container} mt-10`}>
        <p className="border-t border-medical-line/40 pt-6 text-center text-xs text-medical-muted">
          © {new Date().getFullYear()} {config.appName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
