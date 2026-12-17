import express from "express";
import {
  getAppointmentStatistics,
  getDoctorAppointmentStatistics,
  getAppointmentStatisticsByDate
} from "../controllers/statisticsController.js";
import authAdmin from "../middleware/authAdmin.js";
import authDoctor from "../middleware/authDoctor.js";

const router = express.Router();

router.get("/admin", authAdmin, getAppointmentStatistics);
router.get("/admin/date-range", authAdmin, getAppointmentStatisticsByDate);

router.get("/doctor", authDoctor, getDoctorAppointmentStatistics);
router.get("/doctor/date-range", authDoctor, getAppointmentStatisticsByDate);

export default router;
