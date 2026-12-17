export const SLICE_MINUTES = 30;
export const HORIZON_DAYS = 14;

export function normalizeUTC(dateLike) {
  const d = new Date(dateLike);
  d.setUTCMilliseconds(0);
  return d;
}

export function sameMs(a, b) {
  return normalizeUTC(a).getTime() === normalizeUTC(b).getTime();
}

export function dedupe(dates) {
  const seen = new Set();
  return dates
    .map(normalizeUTC)
    .filter(d => {
      const t = d.getTime();
      if (seen.has(t)) return false;
      seen.add(t);
      return true;
    });
}

export function weekdayUTC(dateLike) {
  return new Date(dateLike).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });
}

// Slots hold wall-clock time in their UTC fields, so the weekday and hours are both read in UTC
// (the server's own time zone must not matter). A slot fits when it starts within working hours
// and before the end time, exactly like the slot list the patient chooses from.
export function fitsWorkingHours(dateUtc, working) {
  if (!working.days.includes(weekdayUTC(dateUtc))) return false;
  const [hs, ms] = working.start.split(":").map(Number);
  const [he, me] = working.end.split(":").map(Number);
  const s = new Date(dateUtc);
  const e = new Date(dateUtc);
  s.setUTCHours(hs, ms, 0, 0);
  e.setUTCHours(he, me, 0, 0);
  return dateUtc >= s && dateUtc < e;
}
