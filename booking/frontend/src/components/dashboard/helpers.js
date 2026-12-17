// Shared class names and small formatting helpers for the patient dashboard.

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-light-blue focus-visible:ring-offset-2 focus-visible:ring-offset-medical-base";
const BTN = `inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;

/** Button class names, so every dashboard button looks and focuses the same way. */
export const buttonClass = {
  primary: `${BTN} bg-medical-blue text-white hover:bg-medical-blue-hover`,
  secondary: `${BTN} bg-medical-surface text-medical-text hover:bg-medical-surface-hover`,
  danger: `${BTN} bg-red-500/10 text-red-300 hover:bg-red-500/20`,
  ghost: `${BTN} text-medical-subtle hover:text-white hover:bg-medical-surface`,
};
export const focusRing = FOCUS;

/** A doctor's display name with a single "Dr." prefix (names in the database may already have one). */
export function doctorName(name) {
  if (!name) return "Doctor";
  return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
}

/** Best error text for a failed axios call. */
export function errorMessage(err, fallback = "Please check your connection and try again.") {
  return err?.response?.data?.message || (err?.message && err.message !== "Network Error" ? err.message : fallback);
}

/**
 * Splits a slot ISO string into readable date and time without any time-zone conversion:
 * slots store the hospital's wall-clock time in their UTC fields.
 */
export function formatSlot(isoString, locale) {
  const [date, rest = ""] = isoString.split("T");
  const [year, month, day] = date.split("-");
  const formattedDate = new Date(year, month - 1, day).toLocaleDateString(locale, {
    weekday: "short",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return { formattedDate, formattedTime: formatClock(rest.substring(0, 5)) };
}

/** "14:30" -> "2:30 PM" */
export function formatClock(hhmm) {
  const [hours, minutes] = hhmm.split(":");
  const hour = parseInt(hours, 10);
  if (Number.isNaN(hour)) return hhmm;
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}

/** "2026-12-13" -> "Sunday, December 13, 2026", read as a calendar date (no time-zone shift). */
export function formatDay(yyyyMmDd, locale, options = { weekday: "long", year: "numeric", month: "long", day: "numeric" }) {
  const [year, month, day] = yyyyMmDd.split("-");
  return new Date(year, month - 1, day).toLocaleDateString(locale, options);
}
