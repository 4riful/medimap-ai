// Shared class names for the public (logged-out) pages, so buttons and focus rings look the same everywhere.

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medical-light-blue ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-medical-dark';

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-200 ' +
  'disabled:cursor-not-allowed disabled:bg-medical-disabled ' + focusRing;

// Darker blue than medical-blue so white text keeps enough contrast
export const primaryButton = `${buttonBase} bg-medical-blue-hover text-white hover:bg-medical-blue`;

export const secondaryButton =
  `${buttonBase} bg-medical-blue/15 text-medical-light-blue hover:bg-medical-blue/25`;

export const ghostButton =
  `${buttonBase} border border-medical-line text-medical-text hover:bg-medical-surface-hover`;

export const card = 'rounded-2xl border border-medical-line/60 bg-medical-surface';

export const container = 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8';
