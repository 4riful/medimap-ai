import { useCallback, useContext, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { AdminContext } from './context/AdminContext';
import { DoctorContext } from './context/DoctorContext';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';

import Login from './pages/Login';

import AddDoctor from './pages/Admin/AddDoctor';
import AllAppointments from './pages/Admin/AllAppointments';
import Dashboard from './pages/Admin/Dashboard';
import Departments from './pages/Admin/Departments';
import DoctorsList from './pages/Admin/DoctorsList';
import ManageUsers from './pages/Admin/ManageUsers';
import NotifyDoctor from './pages/Admin/NotifyDoctor';

import DoctorAppointments from './pages/Doctor/DoctorAppointments';
import DoctorDashboard from './pages/Doctor/DoctorDashboard';
import DoctorProfile from './pages/Doctor/DoctorProfile';
import DoctorSlots from './pages/Doctor/DoctorSlots';

// Private layout for all signed-in routes. The page itself scrolls (one natural scroll, also on
// phones); the sidebar and the navbar stay in view with sticky positioning.
const PrivateLayout = () => {
  const { dToken } = useContext(DoctorContext);
  const { aToken } = useContext(AdminContext);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const defaultRoute = dToken ? "/doctor-dashboard" : "/admin-dashboard";

  return (
    <div className="flex min-h-screen text-nord-light">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-800 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <Sidebar mobileOpen={menuOpen} onClose={closeMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setMenuOpen(true)} menuOpen={menuOpen} />
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 focus:outline-none sm:p-6">
          <Routes>
            <Route path="/" element={<Navigate to={defaultRoute} replace />} />
            {/* Each role only gets its own pages; anything else goes to that role's dashboard */}
            {aToken && (
              <>
                <Route path="/admin-dashboard" element={<Dashboard />} />
                <Route path="/all-appointments" element={<AllAppointments />} />
                <Route path="/add-doctor" element={<AddDoctor />} />
                <Route path="/doctor-list" element={<DoctorsList />} />
                <Route path="/departments" element={<Departments />} />
                <Route path="/manage-users" element={<ManageUsers />} />
                <Route path="/notify-doctor" element={<NotifyDoctor />} />
              </>
            )}
            {dToken && (
              <>
                <Route path="/doctor-dashboard" element={<DoctorDashboard />} />
                <Route path="/doctor-appointments" element={<DoctorAppointments />} />
                <Route path="/doctor-profile" element={<DoctorProfile />} />
                <Route path="/doctor-slots" element={<DoctorSlots />} />
              </>
            )}

            <Route path="*" element={<Navigate to={defaultRoute} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

const App = () => {
  const { dToken } = useContext(DoctorContext);
  const { aToken } = useContext(AdminContext);
  const isAuthenticated = dToken || aToken;

  return (
    <>
      {/* Bottom: toasts never cover the top bar or the menu button on phones */}
      <ToastContainer theme="dark" position="bottom-right" newestOnTop />
      <Routes>
        {!isAuthenticated ? (
          <>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        ) : (
          <Route path="*" element={<PrivateLayout />} />
        )}
      </Routes>
    </>
  );
};

export default App;
