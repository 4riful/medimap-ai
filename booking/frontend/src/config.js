// Every site-wide setting in one place. Values come from the .env file (see .env.example);
// the fallbacks only keep local development working when a value is missing.

const env = import.meta.env;

export const config = {
  appName: env.VITE_APP_NAME || "MediMap AI",
  backendUrl: env.VITE_BACKEND_URL || "",
  // Contact details are optional: anything left empty is simply not shown
  supportEmail: env.VITE_SUPPORT_EMAIL || "",
  supportPhone: env.VITE_SUPPORT_PHONE || "",
  supportAddress: env.VITE_SUPPORT_ADDRESS || "",
  // Currency for fees, as an ISO 4217 code (USD, EUR, BDT, ...)
  currency: env.VITE_CURRENCY || "USD",
  // Time zone used to display slot dates and times
  timeZone: env.VITE_TIME_ZONE || "UTC",
  locale: env.VITE_LOCALE || "en-US",
  // Botpress web chat; the chat is hidden when this is empty
  botpressClientId: env.VITE_BOTPRESS_CLIENT_ID || "",
};

const moneyFormatter = new Intl.NumberFormat(config.locale, {
  style: "currency",
  currency: config.currency,
  maximumFractionDigits: 2,
});

/** Formats a fee for display, e.g. 50 -> "$50.00". */
export function formatMoney(amount) {
  const value = Number(amount);
  return Number.isFinite(value) ? moneyFormatter.format(value) : "";
}

export default config;
