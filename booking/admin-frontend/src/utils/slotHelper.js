// Slot length used by the backend's public slot grid
export const SLICE_MINUTES = 30;

// Drops milliseconds so slot times compare equal to the backend's stored values
export function normalizeUTC(dateLike) {
  const d = new Date(dateLike);
  d.setUTCMilliseconds(0);
  return d;
}
