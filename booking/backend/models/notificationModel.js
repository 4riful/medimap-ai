import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "recipientType"
    },
    recipientType: {
      type: String,
      required: true,
      enum: ["User", "Doctor", "Admin"]
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "senderType"
    },
    senderType: {
      type: String,
      enum: ["User", "Doctor", "Admin"]
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
export default Notification;
