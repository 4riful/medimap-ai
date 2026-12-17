// Routes the public pages link to, in one place.

export const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/departments', label: 'Departments' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

/** Public profile of one doctor. */
export const doctorProfilePath = id => `/doctor/${id}`;

/** Doctors list filtered to one department. */
export const departmentDoctorsPath = name => `/doctors/${encodeURIComponent(name)}`;

// Booking lives in the patient dashboard; logged-out visitors are sent to sign in first
export const BOOKING_PATH = '/dashboard/book';

/** Book page with this doctor (and their department) already selected. */
export const bookDoctorPath = id => `${BOOKING_PATH}?doctorId=${encodeURIComponent(id)}`;

/** Book page with this department already selected. */
export const bookDepartmentPath = name => `${BOOKING_PATH}?department=${encodeURIComponent(name)}`;
