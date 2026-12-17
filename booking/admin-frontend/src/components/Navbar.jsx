/* eslint-disable react/prop-types -- small presentational components; the project does not depend on prop-types */
import { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiLogOut, FiMenu } from 'react-icons/fi';
import { AdminContext } from '../context/AdminContext';
import { DoctorContext } from '../context/DoctorContext';
import config from '../config';
import NotificationButton from './NotificationButton';
import BrandMark from './shell/BrandMark';

const Navbar = ({ onMenuClick = () => {}, menuOpen = false }) => {
  const { dToken, setDToken } = useContext(DoctorContext);
  const { aToken, setAToken } = useContext(AdminContext);
  const navigate = useNavigate();

  const logout = () => {
    navigate('/login');
    if (dToken) {
      setDToken('');
      localStorage.removeItem('dToken');
    }

    if (aToken) {
      setAToken('');
      localStorage.removeItem('aToken');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/80 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        {/* Phone: open the navigation drawer */}
        <button
          type="button"
          onClick={onMenuClick}
          className="-ml-1 rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white md:hidden"
          aria-label="Open menu"
          aria-controls="app-sidebar"
          aria-expanded={menuOpen}
        >
          <FiMenu size={22} />
        </button>

        {/* The sidebar carries the brand on desktop; repeat it here on phones */}
        <div className="flex min-w-0 items-center gap-2 md:hidden">
          <BrandMark />
          <span className="truncate text-base font-semibold text-white">{config.appName}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <NotificationButton />

        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-2 rounded-full bg-slate-800 px-3 py-2 text-sm text-slate-100 ring-1 ring-inset ring-slate-700 transition-colors hover:bg-slate-700 sm:px-4"
          aria-label="Log out"
        >
          <FiLogOut size={18} aria-hidden="true" />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
