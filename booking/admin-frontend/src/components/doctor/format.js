// Display helpers for appointment slots in the doctor portal.
// Slots store the hospital's wall-clock time in their UTC fields, so they are read back in UTC.
import { config } from "../../config";

export const formatSlotDate = (dateString) =>
  new Date(dateString).toLocaleDateString(config.locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export const formatSlotTime = (dateString) =>
  new Date(dateString).toLocaleTimeString(config.locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
