import { useContext } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import PublicLayout from './layouts/PublicLayout';

import Home         from './pages/Home';
import Departments  from './pages/Departments';
import Doctors      from './pages/Doctors';
import About        from './pages/About';
import Contact      from './pages/Contact';
import Appointment  from './pages/Appointment';

import Login        from './pages/Login';
import Register     from './pages/Register';
import VerifyEmail  from './pages/VerifyEmail';
import VerifyCode   from './pages/VerifyCode';

import DashboardLayout from './pages/dashboard/DashboardLayout';
import Overview        from './pages/dashboard/Overview';
import Profile         from './pages/dashboard/Profile';
import Appointments    from './pages/dashboard/Appointments';
import Book            from './pages/dashboard/Book';

import { AppContext } from './context/AppContext';

// Signed-out visitors to /dashboard/* go to sign in, then come back to the page they asked for
function RedirectToLogin() {
  const { pathname, search } = useLocation();
  return <Navigate to={`/login?redirect=${encodeURIComponent(pathname + search)}`} replace />;
}

export default function App() {
  const { token } = useContext(AppContext);

  return (
    <>
      <ToastContainer
        theme="dark"
        position="bottom-right" /* never covers the top bar or the menu button on phones */
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />

      <Routes>
        {/* Public pages, wrapped in the navbar and footer */}
        <Route element={<PublicLayout />}>
          <Route path="/"                    element={<Home />} />
          <Route path="/departments"         element={<Departments />} />
          <Route path="/doctors"             element={<Doctors />} />
          <Route path="/doctors/:speciality" element={<Doctors />} />
          <Route path="/about"               element={<About />} />
          <Route path="/contact"             element={<Contact />} />
          {/* Public doctor profile; /appointment/:docId is the older path for the same page */}
          <Route path="/doctor/:docId"       element={<Appointment />} />
          <Route path="/appointment/:docId"  element={<Appointment />} />

          <Route path="/login"       element={<Login />} />
          <Route path="/register"    element={<Register />} />
          <Route path="/verify"      element={<VerifyEmail />} />
          <Route path="/verify-code" element={<VerifyCode />} />
        </Route>

        {/* Patient dashboard (signed in only) */}
        <Route
          path="/dashboard/*"
          element={
            token
              ? <DashboardLayout />
              : <RedirectToLogin />
          }
        >
          <Route index               element={<Overview />} />
          <Route path="profile"      element={<Profile />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="book"         element={<Book />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
