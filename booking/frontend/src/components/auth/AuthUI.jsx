/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
// Shared building blocks for the sign-in, sign-up and verification pages.
import { useId, useState } from 'react';

/** Centered card used by every auth page. */
export function AuthCard({ icon, title, subtitle, children, footer }) {
  return (
    <div className="min-h-[80vh] flex items-center justify-center bg-medical-base px-4 py-10 sm:py-16">
      <div className="w-full max-w-md">
        <div className="bg-medical-deep border border-medical-line rounded-2xl shadow-xl p-6 sm:p-8">
          <div className="text-center mb-6 sm:mb-8">
            {icon && (
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-medical-blue/15 text-medical-light-blue flex items-center justify-center">
                {icon}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold text-medical-text">{title}</h1>
            {subtitle && <p className="mt-2 text-sm sm:text-base text-medical-subtle">{subtitle}</p>}
          </div>
          {children}
        </div>
        {footer && <div className="mt-6 text-center text-sm text-medical-subtle">{footer}</div>}
      </div>
    </div>
  );
}

const inputBase =
  'w-full rounded-lg bg-medical-surface border px-3.5 py-2.5 text-medical-text placeholder:text-medical-muted/70 ' +
  'transition-colors focus:outline-none focus:ring-2 focus:ring-medical-blue focus:border-transparent ' +
  'disabled:opacity-60 disabled:cursor-not-allowed';

/**
 * Labelled input with an optional inline error and hint.
 * type="password" adds a show/hide toggle.
 */
export function Field({ label, error, hint, type = 'text', id, children, 'aria-describedby': extraDescribedBy, ...inputProps }) {
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  const describedBy = [error && errorId, hint && !error && hintId, extraDescribedBy].filter(Boolean).join(' ') || undefined;
  const borderClass = error ? 'border-red-400/80' : 'border-medical-line hover:border-medical-subtle/60';

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium text-medical-text mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${inputBase} ${borderClass} ${isPassword ? 'pr-12' : ''}`}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(v => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            aria-controls={inputId}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-medical-subtle hover:text-medical-text rounded-r-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue"
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>
      {children}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-sm text-red-300 flex items-start gap-1.5">
          <svg className="w-4 h-4 mt-0.5 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-4a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-medical-subtle">{hint}</p>
      )}
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
    </svg>
  );
}

/** Full-width primary button with a loading state. */
export function SubmitButton({ loading, loadingText, children, type = 'submit', disabled, ...props }) {
  return (
    <button
      type={type}
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-medical-blue px-4 py-3 font-semibold text-white shadow-md transition-colors hover:bg-medical-blue-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-light-blue focus-visible:ring-offset-2 focus-visible:ring-offset-medical-deep disabled:bg-medical-disabled disabled:text-medical-text/70 disabled:shadow-none disabled:cursor-not-allowed"
      {...props}
    >
      {loading && <Spinner />}
      {loading ? loadingText : children}
    </button>
  );
}

/** Error banner shown above a form when the server rejects it. */
export function FormAlert({ tone = 'error', children }) {
  if (!children) return null;
  const styles = {
    error: 'border-red-400/40 bg-red-500/10 text-red-200',
    info: 'border-medical-blue/40 bg-medical-blue/10 text-medical-text',
    success: 'border-medical-green/40 bg-medical-green/10 text-medical-text',
  };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-5 rounded-lg border px-4 py-3 text-sm ${styles[tone]}`}>
      {children}
    </div>
  );
}

export const linkClass =
  'font-medium text-medical-light-blue hover:text-medical-text underline-offset-4 hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EyeIcon() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
    </svg>
  );
}

export function MailIcon() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
    </svg>
  );
}

export function ShieldIcon() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  );
}

export function UserIcon() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );
}
