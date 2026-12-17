// Formats a slot as "YYYY-MM-DD HH:mm:ss". Slots store the hospital's wall-clock time in their
// UTC fields (a 14:00 slot is saved as 14:00Z), so the time is read back in UTC.
export function formatSlot(input) {
  const d = new Date(input);
  if (isNaN(d.getTime())) {
    throw new Error("Invalid date passed to formatSlot");
  }
  const pad = n => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
         `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}
