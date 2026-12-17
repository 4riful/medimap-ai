// Tailwind class helpers shared by the admin management pages.

/** Classes for text inputs, selects and textareas; red border when the field has an error. */
export function inputClass(hasError = false, extra = "") {
  return `w-full rounded-lg border bg-slate-900/60 px-3 py-2 text-sm text-nord-light placeholder-slate-500 [color-scheme:dark] transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-red-500 focus:ring-red-500/60"
      : "border-slate-600 hover:border-slate-500 focus:border-nord-accent focus:ring-nord-accent/40"
  } ${extra}`;
}
