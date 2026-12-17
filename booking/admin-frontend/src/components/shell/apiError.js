import { toast } from 'react-toastify';

/**
 * Turns a failed axios request into a short message people can act on.
 * 401 means the sign-in token is missing or expired; 403 means this account may not do it.
 */
export const apiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const status = error?.response?.status;
  const serverMessage = error?.response?.data?.message;
  if (status === 401) return 'Your session has expired. Log out and sign in again.';
  if (status === 403) return serverMessage || "Your account isn't allowed to do that.";
  if (serverMessage) return serverMessage;
  if (error?.request && !error?.response) return "Can't reach the server. Check your connection and try again.";
  return fallback;
};

/**
 * Shows the message as an error toast. Several requests usually fail together when a session
 * expires, so identical messages share one toast instead of stacking.
 */
export const toastApiError = (error, fallback) => {
  const message = apiErrorMessage(error, fallback);
  toast.error(message, { toastId: message });
};
