import Notification from "../models/notificationModel.js";

// Which recipientType each signed-in role reads its own notifications as
const RECIPIENT_TYPE_FOR_ROLE = { user: "User", doctor: "Doctor" };

// Admins see everything; users and doctors only their own notifications
function canAccess(auth, recipientType, recipientId) {
  if (auth.role === "admin") return true;
  return RECIPIENT_TYPE_FOR_ROLE[auth.role] === recipientType && auth.id === String(recipientId);
}

export const createNotification = async (req, res, next) => {
  try {
    const { recipient, recipientType, sender, senderType, title, message } = req.body;

    const notification = await Notification.create({
      recipient,
      recipientType,
      sender,
      senderType,
      title,
      message
    });
    res.status(201).json(notification);
  } catch (error) {
    next(error);
  }
};

export const getNotificationsByRecipient = async (req, res, next) => {
  try {
    const { recipientType, recipientId } = req.params;
    if (!canAccess(req.auth, recipientType, recipientId)) {
      return res.status(403).json({ success: false, message: "Not allowed to read these notifications" });
    }
    const notifications = await Notification.find({
      recipient: recipientId,
      recipientType: recipientType
    }).sort({ createdAt: -1 });
    res.status(200).json(notifications);
  } catch (error) {
    next(error);
  }
};

export const updateNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findById(id);
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    if (!canAccess(req.auth, notification.recipientType, notification.recipient)) {
      return res.status(403).json({ success: false, message: "Not allowed to change this notification" });
    }
    // Only the read flag may be changed; everything else stays as it was sent
    if (typeof req.body.isRead === "boolean") notification.isRead = req.body.isRead;
    await notification.save();
    res.status(200).json(notification);
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findById(id);
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    if (!canAccess(req.auth, notification.recipientType, notification.recipient)) {
      return res.status(403).json({ success: false, message: "Not allowed to delete this notification" });
    }
    await notification.deleteOne();
    res.status(200).json({ success: true, message: "Notification deleted successfully" });
  } catch (error) {
    next(error);
  }
};
