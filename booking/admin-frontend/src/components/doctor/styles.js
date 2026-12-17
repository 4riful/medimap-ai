// Shared class strings for the doctor portal (kept apart from ui.jsx so Fast Refresh works).
export const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-nord-accent focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900";

export const buttonStyles = {
  primary: `inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`,
  secondary: `inline-flex items-center justify-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`,
  success: `inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`,
  danger: `inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`,
};
