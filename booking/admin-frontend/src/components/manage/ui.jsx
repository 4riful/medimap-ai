/* eslint-disable react/prop-types -- prop-types is not a dependency of this project */
// Shared building blocks for the admin management pages (departments, doctors, users).
// The admin site always renders in its dark theme, so these use the dark palette directly.
import { forwardRef, useEffect, useId, useRef } from "react";
import { inputClass } from "./styles";
import { FiAlertCircle, FiAlertTriangle, FiCamera, FiInbox, FiRefreshCw } from "react-icons/fi";

/* ---------- Layout ---------- */

export function PageHeader({ title, subtitle, action }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 md:mb-8">
      <div className="min-w-0">
        <h1 className="text-2xl md:text-3xl font-bold text-nord-light">{title}</h1>
        {subtitle && <p className="mt-1 text-sm md:text-base text-slate-400">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </header>
  );
}

export function Card({ as: Tag = "div", className = "", children, ...rest }) {
  return (
    <Tag className={`bg-slate-800 border border-slate-700 rounded-xl shadow-lg ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function Section({ title, description, children }) {
  return (
    <fieldset className="space-y-4">
      <legend className="w-full border-b border-slate-700 pb-2 mb-4">
        <span className="block text-base font-semibold text-nord-light">{title}</span>
        {description && <span className="block text-xs text-slate-400 mt-0.5">{description}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

/* One section of the form: title and short explanation on the left, fields on the right (stacked on small screens). */
export function FormRow({ title, description, children }) {
  return (
    <fieldset className="grid gap-5 px-5 py-6 sm:px-8 sm:py-8 lg:grid-cols-[220px,1fr] lg:gap-10">
      <legend className="contents">
        <span className="block">
          <span className="block text-base font-semibold text-nord-light">{title}</span>
          {description && <span className="mt-1 block text-sm text-slate-400">{description}</span>}
        </span>
      </legend>
      <div className="min-w-0 space-y-5">{children}</div>
    </fieldset>
  );
}

/* ---------- Buttons ---------- */

const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-nord-accent focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900";

const buttonVariants = {
  primary: "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md",
  secondary: "bg-slate-700 hover:bg-slate-600 text-nord-light border border-slate-600",
  danger: "bg-red-600 hover:bg-red-500 text-white shadow-md",
  ghost: "text-slate-300 hover:text-white hover:bg-slate-700",
};

export const Button = forwardRef(function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingText,
  icon: Icon,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}, ref) {
  const sizes = { sm: "px-3 py-1.5 text-sm", md: "px-4 py-2 text-sm md:text-base" };
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${sizes[size]} ${buttonVariants[variant]} ${focusRing} ${className}`}
      {...rest}
    >
      {loading ? <Spinner /> : Icon && <Icon size={size === "sm" ? 15 : 18} aria-hidden="true" />}
      {loading && loadingText ? loadingText : children}
    </button>
  );
});

/** A small square button that only shows an icon; `label` is read out and shown as a tooltip. */
export function IconButton({ icon: Icon, label, tone = "neutral", className = "", ...rest }) {
  const tones = {
    neutral: "text-slate-300 hover:text-white hover:bg-slate-700",
    edit: "text-sky-300 hover:text-white hover:bg-sky-700/60",
    danger: "text-red-300 hover:text-white hover:bg-red-700/70",
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-600 bg-slate-800 transition-colors ${tones[tone]} ${focusRing} ${className}`}
      {...rest}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}

function Spinner({ className = "h-4 w-4" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

/* ---------- Form fields ---------- */

/**
 * A label, the control (passed as a render function receiving the a11y props), a hint and an error.
 * Usage: <Field id="name" label="Name" required error={errors.name}>{p => <input {...p} />}</Field>
 */
export function Field({ id, label, required = false, optional = false, hint, error, className = "", children }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-200 mb-1.5">
        {label}
        {required && (
          <span className="text-red-400 ml-0.5" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="ml-1.5 text-xs font-normal text-slate-400">(optional)</span>}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, className: inputClass(!!error) })}
      {error ? (
        <FieldError id={errorId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={hintId} className="mt-1.5 text-xs text-slate-400">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function FieldError({ id, children }) {
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1 text-xs text-red-300">
      <FiAlertCircle size={13} aria-hidden="true" className="flex-shrink-0" />
      {children}
    </p>
  );
}

/** A group of toggle chips (working days, specialities) with a real label and error. */
export function ChipGroup({ id, label, required, options, selected, onToggle, error, hint, emptyText }) {
  const labelId = `${id}-label`;
  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={error ? `${id}-error` : undefined}>
      <p id={labelId} className="block text-sm font-medium text-slate-200 mb-1.5">
        {label}
        {required && (
          <span className="text-red-400 ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </p>
      {options.length === 0 ? (
        <p className="text-sm text-slate-400 rounded-lg border border-dashed border-slate-600 px-3 py-3">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map(option => {
            const on = selected.includes(option);
            return (
              <button
                key={option}
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(option)}
                className={`px-3 py-1.5 rounded-full border text-sm transition-colors ${focusRing} ${
                  on
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-900/60 border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      )}
      {error ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>
      )}
    </div>
  );
}

/**
 * Round picture picker: shows `src` (or a camera placeholder) with a visible, keyboard-reachable
 * "Upload/Change" button. `onFile` receives the chosen File after type/size checks.
 */
export function ImagePicker({ id, label, src, alt, onFile, onError, error, required, hint, size = "w-28 h-28" }) {
  const MAX_BYTES = 5 * 1024 * 1024;
  const handleChange = e => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!file) return;
    if (!file.type.startsWith("image/")) return onFile(null, "Please choose an image file (JPG, PNG, ...).");
    if (file.size > MAX_BYTES) return onFile(null, "The image must be smaller than 5 MB.");
    onFile(file, null);
  };
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className={`${size} rounded-full overflow-hidden border-2 ${
          error ? "border-red-500" : src ? "border-nord-accent" : "border-dashed border-slate-500"
        } bg-slate-900/60 flex items-center justify-center`}
      >
        {src ? (
          <img src={src} alt={alt} onError={onError} className="w-full h-full object-cover" />
        ) : (
          <FiCamera size={28} className="text-slate-500" aria-hidden="true" />
        )}
      </div>
      <input id={id} type="file" accept="image/*" className="peer sr-only" onChange={handleChange} />
      <label
        htmlFor={id}
        className="mt-3 inline-flex items-center gap-1.5 cursor-pointer rounded-lg border border-slate-600 bg-slate-700 hover:bg-slate-600 px-3 py-1.5 text-sm text-nord-light transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-nord-accent"
      >
        <FiCamera size={15} aria-hidden="true" />
        {src ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        {required && (
          <span className="text-red-400" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {error ? <FieldError>{error}</FieldError> : hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

/* ---------- Data states ---------- */

export function LoadingState({ label = "Loading..." }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400">
      <Spinner className="h-8 w-8 text-nord-accent" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry }) {
  return (
    <Card className="p-8 md:p-10 text-center" role="alert">
      <FiAlertTriangle size={36} className="mx-auto text-amber-400 mb-3" aria-hidden="true" />
      <h2 className="text-lg font-semibold text-nord-light">{title}</h2>
      {message && <p className="mt-1 text-sm text-slate-400 max-w-md mx-auto">{message}</p>}
      {onRetry && (
        <Button variant="secondary" icon={FiRefreshCw} onClick={onRetry} className="mt-5">
          Try again
        </Button>
      )}
    </Card>
  );
}

export function EmptyState({ icon: Icon = FiInbox, title, message, action }) {
  return (
    <Card className="p-8 md:p-10 text-center">
      <Icon size={36} className="mx-auto text-slate-500 mb-3" aria-hidden="true" />
      <h2 className="text-lg font-semibold text-nord-light">{title}</h2>
      {message && <p className="mt-1 text-sm text-slate-400 max-w-md mx-auto">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

/* ---------- Confirm dialog ---------- */

/**
 * Modal asking the admin to confirm a destructive action. Escape or Cancel closes it; focus starts on
 * Cancel so Enter never deletes by accident.
 */
export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", busy = false, onConfirm, onCancel }) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    cancelRef.current?.focus();
    const onKey = e => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={busy ? undefined : onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="relative w-full max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-2xl"
      >
        <div className="flex gap-4">
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-500/15 flex items-center justify-center">
            <FiAlertTriangle className="text-red-400" size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-nord-light">
              {title}
            </h2>
            <div id={messageId} className="mt-1.5 text-sm text-slate-300">
              {message}
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={busy} loadingText="Deleting...">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
