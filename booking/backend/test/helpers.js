// Shared setup for the API tests: an in-memory MongoDB, the Express app, and small factories.
// Every test file runs in its own process (node --test), so each gets a fresh database.
import { after, before, beforeEach } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.JWT_SECRET = "test-secret";
process.env.TIME_ZONE = "UTC";
delete process.env.SMTP_HOST;

const { default: app } = await import("../app.js");
const { default: Appointment } = await import("../models/appointmentModel.js");
const { default: Department } = await import("../models/departmentModel.js");
const { default: Doctor } = await import("../models/doctorModel.js");
const { default: Notification } = await import("../models/notificationModel.js");
const { default: User } = await import("../models/userModel.js");

export { app, Appointment, Department, Doctor, Notification, User };

let server;
before(async () => {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  await Appointment.syncIndexes();
});
beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map(c => c.deleteMany({})));
});
after(async () => {
  await mongoose.disconnect();
  await server.stop();
});

export const tokenFor = (role, id = new mongoose.Types.ObjectId()) =>
  `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}`;

export const adminToken = () => tokenFor("admin");

// A doctor who works every day from 09:00 to 17:00
export async function makeDoctor(overrides = {}) {
  const department = await Department.create({ name: `Dept ${Math.random()}`, specialities: ["General"] });
  return Doctor.create({
    name: "Dr Test",
    email: `doc${Math.random()}@test.local`,
    password: "x",
    speciality: ["General"],
    degree: "MBBS",
    experience: "5 years",
    about: "Test doctor",
    fees: 40,
    department: department._id,
    workingHours: {
      start: "09:00",
      end: "17:00",
      days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    },
    ...overrides
  });
}

export const makeUser = (overrides = {}) =>
  User.create({ name: "Pat Patient", email: `pat${Math.random()}@test.local`, password: "x", emailVerified: true, ...overrides });

// A slot `days` from today at hh:mm, as the API stores it (wall-clock time in UTC fields)
export function slotOn(days, hh = 10, mm = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hh, mm, 0, 0);
  return d;
}

export const book = (doctor, user, slot, status = "booked") =>
  Appointment.create({ docId: doctor._id, userId: user._id, slot, amount: doctor.fees, status });
