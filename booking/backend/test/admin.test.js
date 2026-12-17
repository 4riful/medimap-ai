import assert from "node:assert/strict";
import { describe, it } from "node:test";
import bcrypt from "bcrypt";
import request from "supertest";
import { adminToken, app, Appointment, book, Doctor, makeDoctor, makeUser, Notification, slotOn, tokenFor, User } from "./helpers.js";

describe("PUT /api/admin/users/:id", () => {
  it("changes the allowed fields and ignores everything else", async () => {
    const user = await makeUser({ emailVerified: false, verificationToken: "abc" });
    const res = await request(app)
      .put(`/api/admin/users/${user._id}`)
      .set("Authorization", adminToken())
      .send({
        name: "New Name",
        phone: "555",
        address: JSON.stringify({ line1: "1 Main St", evil: "x" }),
        emailVerified: true,
        verificationToken: "hacked",
        createdAt: "2000-01-01"
      });

    assert.equal(res.status, 200);
    const saved = await User.findById(user._id).select("+verificationToken").lean();
    assert.equal(saved.name, "New Name");
    assert.equal(saved.phone, "555");
    assert.equal(saved.address.line1, "1 Main St");
    assert.equal(saved.address.evil, undefined);
    assert.equal(saved.emailVerified, false);
    assert.equal(saved.verificationToken, "abc");
    assert.notEqual(new Date(saved.createdAt).getFullYear(), 2000);
    assert.equal(res.body.user.password, undefined);
  });

  it("hashes a new password and rejects a short one", async () => {
    const user = await makeUser();
    const short = await request(app).put(`/api/admin/users/${user._id}`).set("Authorization", adminToken()).send({ password: "123" });
    assert.equal(short.status, 400);

    await request(app).put(`/api/admin/users/${user._id}`).set("Authorization", adminToken()).send({ password: "long-enough-1" });
    const saved = await User.findById(user._id).select("+password");
    assert.ok(await bcrypt.compare("long-enough-1", saved.password));
  });

  it("refuses an email that belongs to another patient", async () => {
    const taken = await makeUser({ email: "taken@test.local" });
    const user = await makeUser();
    const res = await request(app).put(`/api/admin/users/${user._id}`).set("Authorization", adminToken()).send({ email: taken.email });
    assert.equal(res.status, 400);
  });

  it("is closed to patients and doctors", async () => {
    const user = await makeUser();
    for (const role of ["user", "doctor"]) {
      const res = await request(app).put(`/api/admin/users/${user._id}`).set("Authorization", tokenFor(role)).send({ name: "x" });
      assert.equal(res.status, 401);
    }
  });
});

describe("PUT /api/appointments/update/:id", () => {
  it("only changes the status, never the slot, fee, people or payment", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const appt = await book(doctor, user, slotOn(2));

    const res = await request(app)
      .put(`/api/appointments/update/${appt._id}`)
      .set("Authorization", adminToken())
      .send({ amount: 0, payment: true, slot: slotOn(5), userId: doctor._id });
    assert.equal(res.status, 400);

    const saved = await Appointment.findById(appt._id);
    assert.equal(saved.amount, 40);
    assert.equal(saved.payment, false);
    assert.equal(saved.slot.getTime(), appt.slot.getTime());
  });

  it("cancels through the normal cancel logic and notifies both people", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const appt = await book(doctor, user, slotOn(2));

    const res = await request(app).put(`/api/appointments/update/${appt._id}`).set("Authorization", adminToken()).send({ status: "cancelled" });
    assert.equal(res.status, 200);
    assert.equal((await Appointment.findById(appt._id)).status, "cancelled");
    assert.equal(await Notification.countDocuments({ title: "Appointment Cancelled" }), 2);
  });

  it("completes through the normal logic and records the doctor's earnings", async () => {
    const doctor = await makeDoctor();
    const appt = await book(doctor, await makeUser(), slotOn(2));
    await request(app).put(`/api/appointments/update/${appt._id}`).set("Authorization", adminToken()).send({ status: "completed" });
    const saved = await Appointment.findById(appt._id);
    assert.equal(saved.status, "completed");
    assert.equal(saved.payment, true);
    assert.equal((await Doctor.findById(doctor._id)).earnings, 40);
  });

  it("won't cancel a completed visit or complete a cancelled one", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const done = await book(doctor, user, slotOn(2), "completed");
    const gone = await book(doctor, user, slotOn(3), "cancelled");
    const a = await request(app).put(`/api/appointments/update/${done._id}`).set("Authorization", adminToken()).send({ status: "cancelled" });
    const b = await request(app).put(`/api/appointments/update/${gone._id}`).set("Authorization", adminToken()).send({ status: "completed" });
    assert.equal(a.status, 400);
    assert.equal(b.status, 400);
  });

  it("restores a cancelled appointment only while its slot is free", async () => {
    const doctor = await makeDoctor();
    const slot = slotOn(2);
    const first = await book(doctor, await makeUser(), slot, "cancelled");
    const ok = await request(app).put(`/api/appointments/update/${first._id}`).set("Authorization", adminToken()).send({ status: "booked" });
    assert.equal(ok.status, 200);

    await request(app).put(`/api/appointments/update/${first._id}`).set("Authorization", adminToken()).send({ status: "cancelled" });
    await book(doctor, await makeUser(), slot);
    const clash = await request(app).put(`/api/appointments/update/${first._id}`).set("Authorization", adminToken()).send({ status: "booked" });
    assert.equal(clash.status, 400);
  });
});

describe("deleting accounts", () => {
  it("deleting a doctor removes their appointments and tells patients with upcoming visits", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    await book(doctor, user, slotOn(2));
    await book(doctor, user, slotOn(-3), "completed");

    const res = await request(app).delete(`/api/admin/delete-doctor/${doctor._id}`).set("Authorization", adminToken());
    assert.equal(res.status, 200);
    assert.equal(res.body.cancelledAppointments, 1);
    assert.equal(await Appointment.countDocuments({ docId: doctor._id }), 0);
    const note = await Notification.findOne({ recipient: user._id });
    assert.match(note.message, /no longer available/);
  });

  it("deleting a patient removes their appointments and notifications and tells the doctor", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    await book(doctor, user, slotOn(2));
    await Notification.create({ recipient: user._id, recipientType: "User", title: "Old", message: "Old" });

    const res = await request(app).delete(`/api/admin/users/${user._id}`).set("Authorization", adminToken());
    assert.equal(res.status, 200);
    assert.equal(await Appointment.countDocuments({ userId: user._id }), 0);
    assert.equal(await Notification.countDocuments({ recipient: user._id }), 0);
    assert.equal(await Notification.countDocuments({ recipient: doctor._id }), 1);
  });
});

describe("POST /api/doctor/update-profile", () => {
  it("lets a doctor edit their profile but not their email or earnings, and needs an 8-character password", async () => {
    const doctor = await makeDoctor();
    const auth = tokenFor("doctor", doctor._id);
    const short = await request(app).post("/api/doctor/update-profile").set("Authorization", auth).send({ password: "123" });
    assert.equal(short.status, 400);

    const res = await request(app)
      .post("/api/doctor/update-profile")
      .set("Authorization", auth)
      .send({ about: "Updated", email: "new@test.local", earnings: 9999 });
    assert.equal(res.status, 200);
    const saved = await Doctor.findById(doctor._id);
    assert.equal(saved.about, "Updated");
    assert.equal(saved.email, doctor.email);
    assert.equal(saved.earnings, 0);
  });
});
