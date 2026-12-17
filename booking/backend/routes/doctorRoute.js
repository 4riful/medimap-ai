import express from "express";
import {
  doctorList,
  changeAvailability,
  doctorDashboard,
  doctorProfile,
  updateDoctorProfile,
  updateSlotAvailability,
  getDoctorSlots,
  getPublicDoctorSlots
} from "../controllers/doctorController.js";
import authDoctor from "../middleware/authDoctor.js";

const router = express.Router();

// Public; doctors sign in through POST /api/auth/login
router.get("/list", doctorList);
router.get("/slots-public/:id", getPublicDoctorSlots);

router.post("/change-availability", authDoctor, changeAvailability);
router.get("/dashboard", authDoctor, doctorDashboard);
router.get("/profile", authDoctor, doctorProfile);
router.post("/update-profile", authDoctor, updateDoctorProfile);
router.put("/slots/availability", authDoctor, updateSlotAvailability);
router.get("/slots", authDoctor, getDoctorSlots);

export default router;
