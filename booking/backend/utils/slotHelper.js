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

// The hospital's current wall-clock time, stored in the UTC fields like a slot. Comparing a slot
// with this (not with `new Date()`) tells whether it is in the past, whatever the server's zone.
export function hospitalNow(timeZone = process.env.TIME_ZONE || "UTC", now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second));
}
