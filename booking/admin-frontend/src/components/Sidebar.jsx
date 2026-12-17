/* eslint-disable react/prop-types -- small presentational components; the project does not depend on prop-types */
import { useContext, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  AiOutlineHome,
  AiOutlineCalendar,
  AiOutlineUserAdd,
  AiOutlineTeam,
  AiOutlineAppstoreAdd,
  AiOutlineUser,
  AiOutlineMenuFold,
  AiOutlineMenuUnfold,
  AiOutlineClockCircle,
  AiOutlineClose,
} from 'react-icons/ai';
import { RiNotification3Line } from 'react-icons/ri';
import { DoctorContext } from '../context/DoctorContext';
import { AdminContext } from '../context/AdminContext';
import config from '../config';
import BrandMark from './shell/BrandMark';

const ADMIN_LINKS = [
  { to: '/admin-dashboard', label: 'Dashboard', icon: AiOutlineHome },
  { to: '/all-appointments', label: 'Appointments', icon: AiOutlineCalendar },
  { to: '/add-doctor', label: 'Add Doctor', icon: AiOutlineUserAdd },
  { to: '/doctor-list', label: 'Doctors List', icon: AiOutlineTeam },
  { to: '/departments', label: 'Departments', icon: AiOutlineAppstoreAdd },
  { to: '/manage-users', label: 'Manage Users', icon: AiOutlineUser },
  { to: '/notify-doctor', label: 'Notify Doctor', icon: RiNotification3Line },
];

const DOCTOR_LINKS = [
  { to: '/doctor-dashboard', label: 'Dashboard', icon: AiOutlineHome },
  { to: '/doctor-appointments', label: 'Appointments', icon: AiOutlineCalendar },
  { to: '/doctor-slots', label: 'Manage Slots', icon: AiOutlineClockCircle },
  { to: '/doctor-profile', label: 'Profile', icon: AiOutlineUser },
];

/**
 * Main navigation. On desktop (md and up) it sits beside the content and can be collapsed
 * to icons; on phones it is an off-canvas drawer opened from the navbar's menu button.
 */
const Sidebar = ({ mobileOpen = false, onClose = () => {} }) => {
  const { dToken } = useContext(DoctorContext);
  const { aToken } = useContext(AdminContext);
  // Desktop starts with the slim icon-only bar; "Expand menu" at the bottom shows the labels
  const [collapsed, setCollapsed] = useState(true);
  const location = useLocation();

  const links = aToken ? ADMIN_LINKS : dToken ? DOCTOR_LINKS : [];
  const roleLabel = aToken ? 'Admin console' : 'Doctor portal';

  // Close the phone drawer after navigating, and on Escape
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    // The page scrolls as a whole, so stop it scrolling behind the open drawer
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen, onClose]);

  // Labels are always shown in the phone drawer; "collapsed" only applies on desktop
  const hideLabels = collapsed ? 'md:sr-only' : '';

  const navLinkClass = ({ isActive }) =>
    [
      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors',
      isActive
        ? 'bg-slate-700/80 text-white shadow-inner'
        : 'text-slate-400 hover:bg-slate-800 hover:text-white',
      collapsed ? 'md:justify-center md:px-0' : '',
    ].join(' ');

  return (
    <>
      {/* Phone backdrop */}
      <div
        className={`fixed inset-0 z-30 bg-black/60 transition-opacity md:hidden ${
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-slate-900 text-slate-200',
          'transition-[transform,width] duration-300',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'md:sticky md:top-0 md:z-auto md:h-screen md:max-w-none md:translate-x-0',
          collapsed ? 'md:w-20' : 'md:w-64',
        ].join(' ')}
      >
        {/* Brand */}
        <div
          className={`flex h-16 shrink-0 items-center gap-3 border-b border-slate-800 px-4 ${
            collapsed ? 'md:justify-center md:px-0' : ''
          }`}
        >
          <BrandMark />
          <div className={`min-w-0 flex-1 ${hideLabels}`}>
            <p className="truncate text-base font-semibold leading-tight text-white">{config.appName}</p>
            <p className="truncate text-xs text-slate-400">{roleLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
            aria-label="Close menu"
          >
            <AiOutlineClose size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {links.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink to={to} className={navLinkClass} title={collapsed ? label : undefined}>
                  <Icon size={22} className="shrink-0" aria-hidden="true" />
                  <span className={hideLabels}>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Desktop collapse toggle */}
        <div className="hidden shrink-0 border-t border-slate-800 p-3 md:block">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <AiOutlineMenuUnfold size={20} aria-hidden="true" />
            ) : (
              <AiOutlineMenuFold size={20} aria-hidden="true" />
            )}
            <span className={collapsed ? 'sr-only' : ''}>{collapsed ? 'Expand menu' : 'Collapse menu'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
