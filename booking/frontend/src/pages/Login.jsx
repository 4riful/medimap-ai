import { useContext, useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { AppContext } from '../context/AppContext';
import {
  AuthCard, Field, SubmitButton, FormAlert, LockIcon, linkClass, EMAIL_RE,
} from '../components/auth/AuthUI';

/**
 * Where to go after signing in. `?redirect=` is honoured only for paths inside the dashboard
 * (never another site); the legacy `?redirectTo=booking&doctorId=X` opens booking for that doctor.
 */
function redirectTarget(search) {
  const params = new URLSearchParams(search);
  const redirect = params.get('redirect');
  if (redirect && /^\/dashboard(?:[/?#]|$)/.test(redirect)) return redirect;
  if (params.get('redirectTo') === 'booking') {
    const doctorId = params.get('doctorId');
    return doctorId ? `/dashboard/book?doctorId=${encodeURIComponent(doctorId)}` : '/dashboard/book';
  }
  return '/dashboard';
}

function validate({ email, password }) {
  const errors = {};
  if (!email) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(email)) errors.email = 'That doesn’t look like a valid email address. Check for typos.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

export default function Login() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [errors, setErrors]     = useState({});
  const [touched, setTouched]   = useState({});
  const [formError, setFormError] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const { backendUrl, token, setToken } = useContext(AppContext);

  // Show success toast if user landed here via ?token=...
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('token')) {
      toast.success('Your e‑mail is now verified! Please login.');
    }
  }, [location.search]);

  // If already logged in, go straight to the dashboard (or the page that sent us here)
  useEffect(() => {
    if (token) {
      navigate(redirectTarget(location.search), { replace: true });
    }
  }, [token, navigate, location.search]);

  // Re-validate a field as the user types once it has been visited
  const update = (field, value) => {
    const next = { email, password, [field]: value };
    if (field === 'email') setEmail(value);
    else setPassword(value);
    setFormError('');
    if (touched[field]) setErrors(prev => ({ ...prev, [field]: validate(next)[field] }));
  };

  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    setErrors(prev => ({ ...prev, [field]: validate({ email, password })[field] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const found = validate({ email, password });
    setErrors(found);
    setTouched({ email: true, password: true });
    if (Object.keys(found).length) {
      document.getElementById(found.email ? 'login-email' : 'login-password')?.focus();
      return;
    }

    setLoading(true);
    setFormError('');
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/user/login`,
        { email, password }
      );

      if (data.success && data.token) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        toast.success('Login successful! Redirecting…');
        navigate(redirectTarget(location.search), { replace: true });

      } else if (data.code === 'not_verified') {
        // email not verified
        toast.info(data.message || 'Please verify your email first');
        navigate('/verify-code', { state: { email } });

      } else {
        // incorrect credentials or other server‑side rejection
        setFormError(data.message || 'That email and password combination is incorrect.');
      }

    } catch (err) {
      if (err.response) {
        // server responded with a status outside 2xx
        const msg = err.response.data?.message;
        if (err.response.status === 401) {
          setFormError(msg || 'That email and password combination is incorrect.');
        } else {
          setFormError(msg || 'Something went wrong on our side. Please try again in a moment.');
        }
      } else {
        // network error or no response
        setFormError('We couldn’t reach the server. Check your internet connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      icon={<LockIcon />}
      title="Sign in"
      subtitle="Welcome back. Sign in to book and manage your appointments."
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/register" className={linkClass}>Create one</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormAlert>{formError}</FormAlert>

        <Field
          id="login-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="Your email address"
          value={email}
          onChange={e => update('email', e.target.value.trim())}
          onBlur={() => handleBlur('email')}
          error={touched.email ? errors.email : undefined}
          disabled={loading}
          required
        />

        <Field
          id="login-password"
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={e => update('password', e.target.value)}
          onBlur={() => handleBlur('password')}
          error={touched.password ? errors.password : undefined}
          disabled={loading}
          required
        />

        <SubmitButton loading={loading} loadingText="Signing in…">
          Sign in
        </SubmitButton>

        <p className="text-center text-sm text-medical-subtle">
          Have a verification code?{' '}
          <Link to="/verify-code" className={linkClass}>Verify your email</Link>
        </p>
      </form>
    </AuthCard>
  );
}
