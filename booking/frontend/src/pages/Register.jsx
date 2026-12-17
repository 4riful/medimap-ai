import axios from 'axios';
import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AppContext } from '../context/AppContext';
import {
  AuthCard, Field, SubmitButton, FormAlert, UserIcon, linkClass, EMAIL_RE,
} from '../components/auth/AuthUI';

// Mirrors the server's password rule so people see what is missing before submitting
const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: p => p.length >= 8 },
  { label: 'An uppercase letter',    test: p => /[A-Z]/.test(p) },
  { label: 'A lowercase letter',     test: p => /[a-z]/.test(p) },
  { label: 'A number',               test: p => /[0-9]/.test(p) },
  { label: 'A symbol (e.g. ! @ #)',  test: p => /[^A-Za-z0-9]/.test(p) },
];

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter your full name.';
  if (!form.email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'That doesn’t look like a valid email address. Check for typos.';
  if (!form.password) errors.password = 'Choose a password.';
  else if (!PASSWORD_RULES.every(r => r.test(form.password))) errors.password = 'Your password doesn’t meet all the requirements above.';
  if (!form.confirm) errors.confirm = 'Re-enter your password.';
  else if (form.password !== form.confirm) errors.confirm = 'Passwords don’t match.';
  return errors;
}

const FIELD_ORDER = ['name', 'email', 'password', 'confirm'];

export default function Register() {
  const { backendUrl } = useContext(AppContext);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: ''
  });
  const [saving, setSaving]   = useState(false);
  const [errors, setErrors]   = useState({});
  const [touched, setTouched] = useState({});
  const [formError, setFormError] = useState('');

  const passed = PASSWORD_RULES.filter(r => r.test(form.password)).length;
  const strengthLabel = passed < 3 ? 'Weak' : passed < 5 ? 'Almost there' : 'Strong';
  const strengthColor = passed < 3 ? 'bg-red-400' : passed < 5 ? 'bg-amber-400' : 'bg-medical-green';

  const handleChange = (e) => {
    const { name, value } = e.target;
    const next = { ...form, [name]: value };
    setForm(next);
    setFormError('');
    // Live-update errors only for fields the user has already left
    const found = validate(next);
    setErrors(prev => {
      const updated = { ...prev };
      for (const f of FIELD_ORDER) if (touched[f]) updated[f] = found[f];
      return updated;
    });
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched(prev => ({ ...prev, [name]: true }));
    setErrors(prev => ({ ...prev, [name]: validate(form)[name] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // client-side validation
    const found = validate(form);
    setErrors(found);
    setTouched({ name: true, email: true, password: true, confirm: true });
    const firstBad = FIELD_ORDER.find(f => found[f]);
    if (firstBad) {
      document.getElementById(`register-${firstBad}`)?.focus();
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const { data } = await axios.post(
        `${backendUrl}/api/user/register`,
        {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password
        }
      );

      if (data.success) {
        toast.success(data.message || 'Registration successful! Check your email for a link.');
        // redirect to verification code entry
        navigate('/verify-code', { state: { email: form.email.trim() } });
      } else {
        setFormError(data.message || 'We couldn’t create your account. Please check your details and try again.');
      }
    } catch (err) {
      const msg = err.response?.data?.message;
      if (msg) {
        setFormError(msg);
      } else if (!err.response) {
        setFormError('We couldn’t reach the server. Check your internet connection and try again.');
      } else {
        setFormError('Something went wrong while creating your account. Please try again in a moment.');
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldProps = (name) => ({
    id: `register-${name}`,
    name,
    value: form[name],
    onChange: handleChange,
    onBlur: handleBlur,
    error: touched[name] ? errors[name] : undefined,
    disabled: saving,
    required: true,
  });

  return (
    <AuthCard
      icon={<UserIcon />}
      title="Create your account"
      subtitle="Sign up to book appointments and keep track of your visits."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className={linkClass}>Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormAlert>{formError}</FormAlert>

        <Field
          {...fieldProps('name')}
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
        />

        <Field
          {...fieldProps('email')}
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="Your email address"
          hint="We’ll send a verification link to this address."
        />

        <Field
          {...fieldProps('password')}
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a password"
          aria-describedby="register-password-rules"
        >
          <div id="register-password-rules" className="mt-3">
            {form.password && (
              <div className="mb-2 flex items-center gap-3">
                <div className="flex flex-1 gap-1 h-1.5" aria-hidden="true">
                  {PASSWORD_RULES.map((_, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-full ${i < passed ? strengthColor : 'bg-medical-line'}`}
                    />
                  ))}
                </div>
                <span className="text-xs text-medical-subtle w-24 text-right">{strengthLabel}</span>
              </div>
            )}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {PASSWORD_RULES.map(rule => {
                const ok = rule.test(form.password);
                return (
                  <li key={rule.label} className={`flex items-center gap-1.5 ${ok ? 'text-medical-green' : 'text-medical-subtle'}`}>
                    <span aria-hidden="true" className="w-3 text-center">{ok ? '✓' : '•'}</span>
                    {rule.label}
                    <span className="sr-only">{ok ? '(done)' : '(missing)'}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Field>

        <Field
          {...fieldProps('confirm')}
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
        />

        <SubmitButton loading={saving} loadingText="Creating account…">
          Create account
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
