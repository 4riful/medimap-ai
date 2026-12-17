import express from "express";
import {
  createNotification,
  getNotificationsByRecipient,
  updateNotification,
  deleteNotification
} from "../controllers/notificationController.js";
import authAdmin from "../middleware/authAdmin.js";
import authAny from "../middleware/authAny.js";

const router = express.Router();

// Admin only (the "Notify doctor" page)
router.post("/", authAdmin, createNotification);

// The recipient themselves or an admin; the controller checks ownership
router.get("/:recipientType/:recipientId", authAny, getNotificationsByRecipient);
router.patch("/:id", authAny, updateNotification);
router.delete("/:id", authAny, deleteNotification);

export default router;
