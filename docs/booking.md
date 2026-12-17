# Booking application

[Back to the overview](../README.md)

Contents: [User roles and permissions](#user-roles-and-permissions) ·
[API architecture](#api-architecture) · [Data model](#data-model) · [Booking logic](#booking-logic) ·
[Time zone](#time-zone) · [Reminders](#reminders) · [Authentication and authorization](#authentication-and-authorization) ·
[Testing](#testing)

The booking app is where the chat's suggestion turns into an appointment. It has a patient site, a staff site for
admins and doctors, and one Express API on MongoDB. The code is in [`booking/`](../booking/).

## User roles and permissions

- Visitor (patient site): browse departments and doctors, chat with the assistant, register.
- Patient (patient site, `/dashboard`): book, reschedule and cancel appointments, get a reminder the day before,
  edit their profile, read notifications.
- Doctor (staff site): see their appointments, mark them completed or cancel them, set working hours, block
  slots.
- Admin (staff site): manage departments, doctors and patients, see all appointments and statistics, change an
  appointment's status, notify doctors.

| Book page opened from the chat link | Admin dashboard |
|---|---|
| ![Book page with Cardiology pre-selected](images/book-deeplink.png) | ![Admin dashboard](images/admin-dashboard.png) |

## API architecture

![Booking API request flow](diagrams/backend.png)

## Data model

![Booking data model](diagrams/data-model.png)

MongoDB fits because most records are self-contained documents. An appointment refers to its patient and doctor
by id and stores the fee at the time of booking, so a later change to the doctor's fee doesn't change it.

Deleting a doctor or a patient also deletes their appointments and notifications, so nothing is left pointing at a
missing account. Before that, the other person in each upcoming booking gets a notification that it is cancelled.

## Booking logic

- The slot list is computed on request from the doctor's working hours, in 30-minute steps for the next 14 days.
  Each slot is marked available, blocked by the doctor, or booked, and the patient can pick only available ones.
- A unique index on `(docId, slot)` that only counts booked appointments stops double booking, even when two
  patients click at the same moment. A cancelled slot can be booked again.
- Slots that have already started are not offered, and the API refuses to book or move an appointment into the
  past.
- The price is the doctor's fee, read by the server. Whatever amount the browser sends is ignored. Payment is taken
  at the visit: marking an appointment completed also marks it paid and adds the fee to the doctor's earnings.
- An admin can change only an appointment's status. Cancelling and completing run the same code as the doctor's
  buttons. A cancelled appointment can be restored while its slot is still free; a completed one can't be changed.

![Appointment lifecycle](diagrams/states.png)

## Time zone

All slots are in the hospital's time zone, set once as `TIME_ZONE` in the API and `VITE_TIME_ZONE` in both sites.
A slot is stored as its wall-clock time: a 14:00 slot is saved as 14:00 UTC, and every part of the system reads it
back in UTC. The API compares slots with the hospital's current time, which it works out from `TIME_ZONE`, so the
time zone of the server or the browser never changes which slots are shown.

## Reminders

Every 15 minutes the API looks for booked appointments that start within the next 24 hours and sends each patient
one reminder: an in-app notification, and an email when SMTP is set. Rescheduling sends a new reminder for the new
time.

## Authentication and authorization

Patients register with email verification and get a 7-day token. Staff use one form without choosing a role:
`POST /api/auth/login` checks the admin accounts, then the doctor accounts, and the site opens the matching portal.
Unknown emails and wrong passwords get the same message and take the same time, so the form doesn't reveal which
emails exist. Staff tokens last 8 hours.

Every token carries a role, and each route group checks it, so a patient token can't call doctor or admin routes. A
doctor can edit their own profile but not their email, department or earnings, and the public doctor list leaves out
emails, earnings and slot data.

## Testing

`npm test` in `booking/backend/` runs 22 API tests against an in-memory MongoDB, so no database setup is needed.
They cover booking rules (past, outside working hours, double booking, fee), cancel and reschedule permissions,
the slot list, the two admin edit endpoints, the doctor's own profile edit, account deletion, reminders and the time-zone helpers. CI runs them
on every pull request and push to main.
