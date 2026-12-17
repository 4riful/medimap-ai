import Appointment from "../models/appointmentModel.js";
import Notification from "../models/notificationModel.js";
import { formatSlot } from "./dateFormatter.js";
import { hospitalNow } from "./slotHelper.js";
import { sendReminderMail, smtpConfigured } from "./sendEmail.js";

export const REMINDER_HOURS = 24;
const CHECK_EVERY_MINUTES = 15;

// Sends one reminder for every booked appointment that starts within the next REMINDER_HOURS.
// The patient always gets an in-app notification, and an email when SMTP is configured.
export async function sendDueReminders(now = hospitalNow()) {
  const until = new Date(now.getTime() + REMINDER_HOURS * 60 * 60 * 1000);
  const due = await Appointment.find({
    status: "booked",
    reminderSent: { $ne: true },
    slot: { $gte: now, $lte: until }
  })
    .populate("userId", "name email")
    .populate("docId", "name");

  let sent = 0;
  for (const appt of due) {
    // Claim the appointment first, so two overlapping runs can't both send a reminder
    const claimed = await Appointment.updateOne(
      { _id: appt._id, reminderSent: { $ne: true } },
      { $set: { reminderSent: true } }
    );
    if (claimed.modifiedCount === 0 || !appt.userId) continue;

    const when = formatSlot(appt.slot).slice(0, 16);
    const doctorName = appt.docId?.name || "your doctor";
    await Notification.create({
      recipient: appt.userId._id,
      recipientType: "User",
      title: "Appointment Reminder",
      message: `Reminder: you have an appointment with ${doctorName} on ${when}.`
    });

    if (smtpConfigured()) {
      try {
        await sendReminderMail(appt.userId.email, { patientName: appt.userId.name, doctorName, when });
      } catch (err) {
        console.error(`Reminder email for appointment ${appt._id} failed:`, err.message);
      }
    }
    sent++;
  }
  return sent;
}

export function startReminderJob() {
  const run = () => sendDueReminders().catch(err => console.error("Reminder job error:", err));
  run();
  return setInterval(run, CHECK_EVERY_MINUTES * 60 * 1000);
}
