// Small building blocks shared by the patient dashboard pages: loading, error and empty states,
// status badges and button styles.
/* eslint-disable react/prop-types */
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { buttonClass } from "./helpers";

/** Spinner with a visible (and screen-reader) label, used while a view loads its data. */
export function LoadingState({ label = "Loading..." }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-medical-subtle">
      <Loader2 className="w-8 h-8 animate-spin text-medical-blue" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/** Something went wrong while loading; offers a retry when `onRetry` is given. */
export function ErrorState({ title = "Something went wrong", message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center text-center gap-3 py-12 px-6 bg-medical-deep border border-medical-surface rounded-xl">
      <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center">
        <AlertTriangle className="w-6 h-6 text-red-400" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-medium text-white">{title}</h2>
      {message && <p className="text-sm text-medical-subtle max-w-md">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${buttonClass.secondary} mt-2`}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

/** Nothing to show yet; `action` is an optional call to action (e.g. a link). */
export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 py-12 px-6 bg-medical-deep border border-dashed border-medical-line rounded-xl">
      {Icon && (
        <div className="w-12 h-12 rounded-full bg-medical-blue/10 flex items-center justify-center">
          <Icon className="w-6 h-6 text-medical-light-blue" aria-hidden="true" />
        </div>
      )}
      <h2 className="text-lg font-medium text-white">{title}</h2>
      {message && <p className="text-sm text-medical-subtle max-w-md">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

const STATUS_STYLES = {
  booked: "bg-medical-blue/20 text-medical-light-blue",
  completed: "bg-medical-green/20 text-medical-green",
  cancelled: "bg-red-500/15 text-red-300",
};
const STATUS_LABELS = { booked: "Booked", completed: "Completed", cancelled: "Cancelled" };

/** Coloured pill for an appointment status. */
export function StatusBadge({ status }) {
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[status] || "bg-medical-surface text-medical-subtle"}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

/** One labelled value in a <dl>, with an icon; shows a muted placeholder when empty. */
export function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="w-5 h-5 mt-0.5 text-medical-subtle flex-shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-sm text-medical-subtle">{label}</dt>
        <dd className={value ? "text-white break-words" : "text-medical-muted italic"}>{value || "Not added yet"}</dd>
      </div>
    </div>
  );
}
