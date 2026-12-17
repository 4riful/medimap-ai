import {
  Calendar as CalendarIcon,
  ChevronRight,
  Home as HomeIcon,
  LogOut as LogOutIcon,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus as PlusIcon,
  User as UserIcon,
  X as CloseIcon,
} from 'lucide-react';
import { useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { focusRing } from '../../components/dashboard/helpers';
import { config } from '../../config';
import { AppContext } from '../../context/AppContext';
import NotificationButton from './Notification';

const navItems = [
  { to: '',             Icon: HomeIcon,     label: 'Overview' },
  { to: 'profile',      Icon: UserIcon,     label: 'My Profile' },
  { to: 'appointments', Icon: CalendarIcon, label: 'My Appointments' },
  { to: 'book',         Icon: PlusIcon,     label: 'Book Appointment' },
];

/** Title of the current dashboard page, from the last part of the URL. */
function pageTitle(pathname) {
  const sub = pathname.replace(/^\/dashboard\/?/, '').split('/')[0];
  return navItems.find(item => item.to === sub)?.label ?? 'Overview';
}

export default function DashboardLayout() {
  const { setToken } = useContext(AppContext);
  const navigate     = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  // Large screens start with the slim icon-only sidebar; "Expand menu" shows the labels.
  // (The phone menu always shows labels.)
  const [collapsed, setCollapsed] = useState(true);
  const title = pageTitle(pathname);

  const sidebarWidth = collapsed ? 'lg:w-20' : 'lg:w-[280px]';
  const contentOffset = collapsed ? 'lg:ml-20' : 'lg:ml-[280px]';
  const headerOffset = collapsed ? 'lg:left-20' : 'lg:left-[280px]';
  const hideWhenCollapsed = collapsed ? 'lg:sr-only' : '';

  // Name the browser tab after the page, and close the mobile menu after navigating
  useEffect(() => {
    document.title = `${title} | ${config.appName}`;
    setMenuOpen(false);
  }, [title]);

  // Escape closes the mobile menu
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = e => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  function handleLogout() {
    setToken('');
    localStorage.removeItem('token');
    navigate('/login');
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-colors relative group ${focusRing} ${
      collapsed ? 'lg:justify-center lg:px-0' : ''
    } ${
      isActive
        ? 'text-white font-medium bg-medical-surface before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-full before:bg-medical-blue'
        : 'text-medical-subtle hover:bg-medical-surface hover:text-white'
    }`;

  return (
    <div className="relative min-h-screen bg-medical-base">
      {/* Sidebar-coloured strip for the full page height, so long pages never show a gap below the sidebar */}
      <div aria-hidden="true" className={`hidden lg:block absolute inset-y-0 left-0 ${sidebarWidth} bg-medical-deep border-r border-medical-surface transition-[width] duration-200`} />

      {/* Dimmed backdrop behind the mobile menu */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: always visible on large screens, a slide-in menu on smaller ones */}
      <aside
        id="dashboard-sidebar"
        className={`w-[280px] max-w-[85vw] ${sidebarWidth} bg-medical-deep border-r border-medical-surface flex flex-col fixed inset-y-0 left-0 z-40
          transition-[transform,width] duration-200 lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className={`h-[70px] px-6 flex items-center justify-between border-b border-medical-surface ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}>
          <Link to="/" aria-label={config.appName} className={`flex items-center gap-3 rounded ${focusRing}`}>
            <img src="/favicon.svg" alt="" className="h-9 w-9 shrink-0" />
            <span className={`text-xl font-bold bg-gradient-to-r from-medical-blue to-medical-light-blue bg-clip-text text-transparent ${hideWhenCollapsed}`}>
              {config.appName}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
            className={`lg:hidden p-2 -mr-2 rounded-lg text-medical-subtle hover:text-white hover:bg-medical-surface ${focusRing}`}
          >
            <CloseIcon className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Dashboard" className={`flex-1 overflow-y-auto py-6 px-4 space-y-1 ${collapsed ? 'lg:px-3' : ''}`}>
          {navItems.map(({ to, Icon, label }) => (
            <NavLink key={to} to={to} end={to === ''} className={linkClass} title={collapsed ? label : undefined}>
              <Icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <span className={`flex-1 ${hideWhenCollapsed}`}>{label}</span>
              <ChevronRight
                size={16}
                aria-hidden="true"
                className={`opacity-0 group-hover:opacity-100 transition-opacity ${collapsed ? 'lg:hidden' : ''}`}
              />
            </NavLink>
          ))}
        </nav>
        <div className={`p-4 border-t border-medical-surface space-y-1 ${collapsed ? 'lg:px-3' : ''}`}>
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Log out' : undefined}
            className={`w-full flex items-center gap-3 px-4 py-3 text-sm text-medical-subtle hover:bg-medical-surface hover:text-white rounded-lg transition-colors ${focusRing} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            <LogOutIcon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
            <span className={hideWhenCollapsed}>Log out</span>
          </button>
          {/* Collapse / expand (large screens only) */}
          <button
            type="button"
            onClick={() => setCollapsed(c => !c)}
            aria-expanded={!collapsed}
            aria-controls="dashboard-sidebar"
            title={collapsed ? 'Expand menu' : undefined}
            className={`hidden lg:flex w-full items-center gap-3 px-4 py-3 text-sm text-medical-subtle hover:bg-medical-surface hover:text-white rounded-lg transition-colors ${focusRing} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
          >
            {collapsed
              ? <PanelLeftOpen className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              : <PanelLeftClose className="w-5 h-5 flex-shrink-0" aria-hidden="true" />}
            <span className={hideWhenCollapsed}>{collapsed ? 'Expand menu' : 'Collapse menu'}</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className={`${contentOffset} flex flex-col min-h-screen transition-[margin] duration-200`}>
        {/* Top bar */}
        <header className={`h-[70px] flex items-center gap-3 bg-medical-deep border-b border-medical-surface px-4 sm:px-6 fixed top-0 right-0 left-0 ${headerOffset} z-20 transition-[left] duration-200`}>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-controls="dashboard-sidebar"
            aria-expanded={menuOpen}
            className={`lg:hidden p-2 -ml-2 rounded-lg text-medical-subtle hover:text-white hover:bg-medical-surface ${focusRing}`}
          >
            <MenuIcon className="w-6 h-6" aria-hidden="true" />
          </button>
          <h1 className="flex-1 min-w-0 truncate text-lg font-medium text-white">{title}</h1>
          <NotificationButton />
        </header>

        {/* Page content */}
        <main className="flex-1 px-4 py-6 sm:p-8 mt-[70px]">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
