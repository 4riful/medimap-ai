import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { app, Appointment, book, makeDoctor, makeUser, slotOn, tokenFor } from "./helpers.js";

const bookAs = (user, doctor, slot) =>
  request(app).post("/api/appointments/book").set("Authorization", tokenFor("user", user._id)).send({ docId: doctor._id, slot: slot.toISOString() });

describe("POST /api/appointments/book", () => {
  it("books a free slot at the doctor's fee, whatever amount the browser sends", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const res = await request(app)
      .post("/api/appointments/book")
      .set("Authorization", tokenFor("user", user._id))
      .send({ docId: doctor._id, slot: slotOn(1).toISOString(), amount: 1 });
    assert.equal(res.status, 201);
    assert.equal(res.body.appointment.amount, 40);
  });

  it("refuses a slot in the past, outside working hours, or already taken", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    assert.equal((await bookAs(user, doctor, slotOn(-1))).status, 400);
    assert.equal((await bookAs(user, doctor, slotOn(1, 20))).status, 400);

    assert.equal((await bookAs(user, doctor, slotOn(1))).status, 201);
    const second = await bookAs(await makeUser(), doctor, slotOn(1));
    assert.equal(second.status, 400);
    assert.equal(second.body.message, "Slot already booked");
  });

  it("lets a cancelled slot be booked again", async () => {
    const doctor = await makeDoctor();
    await book(doctor, await makeUser(), slotOn(1), "cancelled");
    assert.equal((await bookAs(await makeUser(), doctor, slotOn(1))).status, 201);
  });

  it("needs a patient sign-in", async () => {
    const doctor = await makeDoctor();
    const res = await request(app).post("/api/appointments/book").send({ docId: doctor._id, slot: slotOn(1).toISOString() });
    assert.equal(res.status, 401);
  });
});

describe("patient cancel and reschedule", () => {
  it("a patient can cancel their own appointment but not someone else's", async () => {
    const doctor = await makeDoctor();
    const owner = await makeUser();
    const appt = await book(doctor, owner, slotOn(1));

    const other = await request(app).delete(`/api/appointments/user/${appt._id}`).set("Authorization", tokenFor("user"));
    assert.equal(other.status, 403);
    const mine = await request(app).delete(`/api/appointments/user/${appt._id}`).set("Authorization", tokenFor("user", owner._id));
    assert.equal(mine.status, 200);
  });

  it("rescheduling moves the slot, rejects past times and resets the reminder", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const appt = await book(doctor, user, slotOn(1));
    await Appointment.updateOne({ _id: appt._id }, { reminderSent: true });
    const auth = tokenFor("user", user._id);

    const past = await request(app).put(`/api/appointments/user/${appt._id}`).set("Authorization", auth).send({ slot: slotOn(-1).toISOString() });
    assert.equal(past.status, 400);

    const moved = await request(app).put(`/api/appointments/user/${appt._id}`).set("Authorization", auth).send({ slot: slotOn(3, 11).toISOString() });
    assert.equal(moved.status, 200);
    const saved = await Appointment.findById(appt._id);
    assert.equal(saved.slot.getTime(), slotOn(3, 11).getTime());
    assert.equal(saved.reminderSent, false);
  });
});

describe("GET /api/doctor/slots-public/:id", () => {
  it("lists 30-minute slots for 14 days, marks booked ones and leaves out the past", async () => {
    const doctor = await makeDoctor();
    await book(doctor, await makeUser(), slotOn(1, 9, 30));

    const res = await request(app).get(`/api/doctor/slots-public/${doctor._id}`);
    assert.equal(res.status, 200);
    const now = Date.now();
    assert.ok(res.body.slots.every(s => new Date(s.slot).getTime() >= now - 1000));
    assert.equal(res.body.slots.find(s => s.slot === slotOn(1, 9, 30).toISOString()).status, "booked");
    // 16 slots a day (09:00 to 16:30); today may be partly over
    assert.ok(res.body.slots.length <= 14 * 16 && res.body.slots.length >= 13 * 16);
  });
});
