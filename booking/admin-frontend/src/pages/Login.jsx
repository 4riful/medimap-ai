import axios from 'axios';
import { useContext, useState } from 'react';
import { toast } from 'react-toastify';
import { AdminContext } from '../context/AdminContext';
import { DoctorContext } from '../context/DoctorContext';
import config from '../config';
import BrandMark from '../components/shell/BrandMark';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { setDToken } = useContext(DoctorContext);
  const { setAToken, backendUrl } = useContext(AdminContext);

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      // One sign-in for all staff: the server checks the account and says whether it is an admin or a doctor
      const { data } = await axios.post(`${backendUrl}/api/auth/login`, { email, password });
      if (!data.success) {
        setError(data.message || 'Sign in failed. Check your email and password.');
        return;
      }
      if (data.role === 'admin') {
        setAToken(data.token);
        localStorage.setItem('aToken', data.token);
        setDToken('');
        localStorage.removeItem('dToken');
        toast.success('Signed in as admin.');
      } else if (data.role === 'doctor') {
        setDToken(data.token);
        localStorage.setItem('dToken', data.token);
        setAToken('');
        localStorage.removeItem('aToken');
        toast.success('Signed in as doctor.');
      } else {
        setError('This account has no access to the staff website.');
      }
    } catch (err) {
      const serverMessage = err.response?.data?.message;
      setError(
        err.response?.status === 401
          ? 'Incorrect email or password.'
          : serverMessage ||
              (err.response ? 'Sign in failed. Please try again.' : "Can't reach the server. Check your connection and try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-600 bg-slate-900/60 px-4 py-3 text-slate-100 placeholder-slate-500 transition focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/40';

  return (
    <main className="flex min-h-screen items-center justify-center bg-nord-bg px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark size="lg" />
          <h1 className="mt-4 text-3xl font-semibold text-white">Sign in to {config.appName}</h1>
          <p className="mt-2 text-slate-400">Staff sign-in for administrators and doctors. You&apos;ll go to the right portal automatically.</p>
        </div>

        <div className="rounded-2xl border border-slate-700/70 bg-slate-800 p-6 shadow-2xl sm:p-8">
          <form onSubmit={onSubmitHandler} className="space-y-5" aria-busy={loading}>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-300">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-300">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
                className={inputClass}
                required
              />
            </div>

            {error && (
              <p
                id="login-error"
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading && (
                <svg className="h-5 w-5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              )}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
};

export default Login;
