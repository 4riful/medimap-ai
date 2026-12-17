import Appointment from "../models/appointmentModel.js";
import Notification from "../models/notificationModel.js";
import { formatSlot } from "./dateFormatter.js";
import { hospitalNow } from "./slotHelper.js";

// Removes everything that points at a deleted doctor or patient, so no appointment or
// notification is left referring to an account that no longer exists. The other person in each
// upcoming booking is told that the visit is cancelled.
export async function removeAccountData(account, role) {
  const field = role === "Doctor" ? "docId" : "userId";
  const upcoming = await Appointment.find({ [field]: account._id, status: "booked", slot: { $gte: hospitalNow() } });

  for (const appt of upcoming) {
    if (role === "Doctor") {
      await Notification.create({
        recipient: appt.userId,
        recipientType: "User",
        title: "Appointment Cancelled",
        message: `Your appointment on ${formatSlot(appt.slot)} was cancelled because the doctor is no longer available. Please book another doctor.`
      });
    } else {
      await Notification.create({
        recipient: appt.docId,
        recipientType: "Doctor",
        title: "Appointment Cancelled",
        message: `The appointment on ${formatSlot(appt.slot)} was cancelled because the patient's account was deleted.`
      });
    }
  }

  const { deletedCount } = await Appointment.deleteMany({ [field]: account._id });
  await Notification.deleteMany({ recipient: account._id, recipientType: role });
  return { cancelled: upcoming.length, deleted: deletedCount };
}
