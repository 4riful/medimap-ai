/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
// Small building blocks shared by the doctor portal pages.
import { FiAlertTriangle, FiInbox, FiRefreshCw } from "react-icons/fi";
import { buttonStyles } from "./styles";

export function PageHeader({ title, description, actions }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-nord-light sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function Card({ title, actions, children, className = "", bodyClassName = "p-4 sm:p-6" }) {
  return (
    <section className={`rounded-xl border border-slate-700 bg-slate-800 shadow-lg ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-4 sm:px-6">
          <h2 className="text-lg font-semibold text-nord-light">{title}</h2>
          {actions}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

const STATUS_STYLES = {
  booked: "bg-blue-500/15 text-blue-300 ring-blue-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  cancelled: "bg-red-500/15 text-red-300 ring-red-500/30",
};

export function StatusBadge({ status = "" }) {
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_STYLES[status] || "bg-slate-500/15 text-slate-300 ring-slate-500/30"
      }`}
    >
      {label}
    </span>
  );
}

export function LoadingState({ label = "Loading…", rows = 3 }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 p-4 sm:p-6">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3" aria-hidden="true">
          <div className="h-10 w-10 shrink-0 rounded-full bg-slate-700" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 rounded bg-slate-700" />
            <div className="h-3 w-1/2 rounded bg-slate-700/60" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, message, icon: Icon = FiInbox }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Icon className="mb-3 h-8 w-8 text-slate-500" aria-hidden="true" />
      <p className="font-medium text-nord-light">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-400">{message}</p>}
    </div>
  );
}

export function ErrorState({ message = "Something went wrong while loading this.", onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <FiAlertTriangle className="mb-3 h-8 w-8 text-amber-400" aria-hidden="true" />
      <p className="font-medium text-nord-light">{message}</p>
      <p className="mt-1 text-sm text-slate-400">Check your connection and try again.</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${buttonStyles.secondary} mt-4`}>
          <FiRefreshCw aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}
