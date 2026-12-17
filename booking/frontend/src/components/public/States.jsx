/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
// Loading, error and empty states shared by the public pages.
import { AlertTriangle, Loader2, SearchX } from 'lucide-react';
import { secondaryButton } from './ui';

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-medical-muted">
      <Loader2 className="h-8 w-8 animate-spin text-medical-light-blue" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10">
        <AlertTriangle className="h-7 w-7 text-red-400" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-medical-text">{title}</h2>
      {message && <p className="text-medical-muted">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${secondaryButton} mt-2 px-5 py-2`}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-medical-blue/10">
        <SearchX className="h-7 w-7 text-medical-light-blue" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold text-medical-text">{title}</h2>
      {message && <p className="text-medical-muted">{message}</p>}
      {action}
    </div>
  );
}
