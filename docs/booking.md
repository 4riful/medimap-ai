# Booking application

[Back to the overview](../README.md)

Contents: [User roles and permissions](#user-roles-and-permissions) ·
[API architecture](#api-architecture) · [Data model](#data-model) · [Booking logic](#booking-logic) ·
[Authentication and authorization](#authentication-and-authorization)

The booking app is where the chat's suggestion turns into an appointment. It has a patient site, a staff site for
admins and doctors, and one Express API on MongoDB. The code is in [`booking/`](../booking/).

## User roles and permissions

- Visitor (patient site): browse departments and doctors, chat with the assistant, register.
- Patient (patient site, `/dashboard`): book, reschedule and cancel appointments, edit their profile, read
  notifications.
- Doctor (staff site): see their appointments, mark them completed, set working hours, block slots.
- Admin (staff site): manage departments, doctors and patients, see all appointments and statistics, notify
  doctors.

| Book page opened from the chat link | Admin dashboard |
|---|---|
| ![Book page with Cardiology pre-selected](images/book-deeplink.png) | ![Admin dashboard](images/admin-dashboard.png) |

## API architecture

![Booking API request flow](diagrams/backend.png)

## Data model

![Booking data model](diagrams/data-model.png)

MongoDB fits because most records are self-contained documents. An appointment keeps a snapshot of the patient and
doctor (`userData`, `docData`), so old appointments still read correctly after a profile changes.

## Booking logic

- Free slots are computed on request from the doctor's working hours, in 30-minute steps for the next 14 days,
  minus blocked slots and slots with a booked appointment.
- A unique index on `(docId, slot)` that only counts booked appointments stops double booking, even when two
  patients click at the same moment. A cancelled slot can be booked again.
- The price is the doctor's fee, read by the server. Whatever amount the browser sends is ignored.

![Appointment lifecycle](diagrams/states.png)

## Authentication and authorization

Patients register with email verification and get a 7-day token. Staff use one form without choosing a role:
`POST /api/auth/login` checks the admin accounts, then the doctor accounts, and the site opens the matching portal.
Unknown emails and wrong passwords get the same message and take the same time, so the form doesn't reveal which
emails exist. Staff tokens last 8 hours.

Every token carries a role, and each route group checks it, so a patient token can't call doctor or admin routes. A
doctor can edit their own profile but not their email, department or earnings, and the public doctor list leaves out
emails, earnings and slot data.
