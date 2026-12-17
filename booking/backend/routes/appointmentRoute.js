import express from "express";
import {
  bookAppointment,
  getUserAppointments,
  getDoctorAppointments,
  cancelAppointment,
  completeAppointment,
  getAllAppointments,
  updateAppointment,
  updateSlotAvailability,
  rescheduleAppointment
} from "../controllers/appointmentController.js";
import authUser from "../middleware/authUser.js";
import authDoctor from "../middleware/authDoctor.js";
import authAdmin from "../middleware/authAdmin.js";

const router = express.Router();

// Patient
router.post("/book", authUser, bookAppointment);
router.get("/user", authUser, getUserAppointments);
router.delete("/user/:appointmentId", authUser, cancelAppointment);
router.put("/user/:appointmentId", authUser, rescheduleAppointment);

// Doctor
router.get("/doctor", authDoctor, getDoctorAppointments);
router.put("/doctor/complete/:appointmentId", authDoctor, completeAppointment);
router.put("/doctor/slots/availability", authDoctor, updateSlotAvailability);
router.delete("/doctor/:appointmentId", authDoctor, cancelAppointment);

// Admin
router.get("/all", authAdmin, getAllAppointments);
router.put("/update/:appointmentId", authAdmin, updateAppointment);
router.delete("/delete/:appointmentId", authAdmin, cancelAppointment);

export default router;
