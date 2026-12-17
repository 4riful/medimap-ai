// Slots hold the hospital's wall-clock time in their UTC fields, so all date maths here is in UTC
function generateSlotsForDay(date, startTime, endTime, durationMin) {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);

  const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  let current = new Date(day);
  current.setUTCHours(sh, sm, 0, 0);

  const endUtc = new Date(day);
  endUtc.setUTCHours(eh, em, 0, 0);

  const out = [];
  while (current < endUtc) {
    out.push(new Date(current));
    current = new Date(current.getTime() + durationMin * 60_000);
  }
  return out;
}

export function generateAvailableSlots(workingHours, dur = 30, days = 7) {
  const today = new Date();
  const result = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() + i
    ));
    const wd = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    if (workingHours.days.includes(wd)) {
      result.push(...generateSlotsForDay(d, workingHours.start, workingHours.end, dur));
    }
  }
  return result;
}
