import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    docId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true
    },
    // Wall-clock time of the slot, stored in the UTC fields (see utils/slotHelper.js)
    slot: {
      type: Date,
      required: true
    },
    // Legacy snapshots; new bookings leave these empty and populate userId/docId instead
    userData: { type: Object, default: {} },
    docData: { type: Object, default: {} },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["booked", "cancelled", "completed"],
      default: "booked"
    },
    payment: { type: Boolean, default: false },
    // Set once the reminder before the visit has been sent (see utils/reminders.js)
    reminderSent: { type: Boolean, default: false }
  },
  { timestamps: true }
);

// One *active* booking per doctor and slot. Cancelled and completed appointments stay in the
// collection for history, so they must not block the slot from being booked again.
appointmentSchema.index(
  { docId: 1, slot: 1 },
  { unique: true, partialFilterExpression: { status: "booked" } }
);

const Appointment = mongoose.models.Appointment || mongoose.model("Appointment", appointmentSchema);
export default Appointment;
