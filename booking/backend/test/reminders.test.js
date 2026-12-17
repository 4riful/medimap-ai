import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Appointment, book, makeDoctor, makeUser, Notification } from "./helpers.js";
import { sendDueReminders } from "../utils/reminders.js";

describe("appointment reminders", () => {
  it("reminds patients once about visits in the next 24 hours", async () => {
    const doctor = await makeDoctor();
    const user = await makeUser();
    const now = new Date("2030-01-01T08:00:00Z");
    const soon = await book(doctor, user, new Date("2030-01-01T15:00:00Z"));
    await book(doctor, user, new Date("2030-01-03T10:00:00Z"));               // too far ahead
    await book(doctor, user, new Date("2030-01-01T16:00:00Z"), "cancelled");  // not booked

    assert.equal(await sendDueReminders(now), 1);
    assert.equal(await sendDueReminders(now), 0);

    const notes = await Notification.find({ recipient: user._id });
    assert.equal(notes.length, 1);
    assert.match(notes[0].message, /Dr Test on 2030-01-01 15:00/);
    assert.equal((await Appointment.findById(soon._id)).reminderSent, true);
  });
});
