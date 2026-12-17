// Slot length used by the backend's public slot grid
export const SLICE_MINUTES = 30;

// Drops milliseconds so slot times compare equal to the backend's stored values
export function normalizeUTC(dateLike) {
  const d = new Date(dateLike);
  d.setUTCMilliseconds(0);
  return d;
}

// The hospital's current wall-clock time, stored in the UTC fields like a slot (same as the
// backend's hospitalNow), so it can be compared with slot times directly.
export function hospitalNow(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second));
}
