import express from "express";
import {
  addDepartment,
  getAllDepartments,
  getDepartmentById,
  updateDepartment,
  deleteDepartment
} from "../controllers/departmentController.js";
import { getDoctorsByDepartment } from "../controllers/doctorController.js";
import authAdmin from "../middleware/authAdmin.js";
import upload from "../middleware/multer.js";

const router = express.Router();

// Public (patient site)
router.get("/getalldepartments", getAllDepartments);
router.get("/doctor-by-department-pub/:departmentId", getDoctorsByDepartment);

// Admin
router.post("/", authAdmin, upload.single("icon"), addDepartment);
router.get("/", authAdmin, getAllDepartments);
router.get("/doctor-by-department/:departmentId", authAdmin, getDoctorsByDepartment);
router.get("/:id", authAdmin, getDepartmentById);
router.put("/:id", authAdmin, upload.single("icon"), updateDepartment);
router.delete("/:id", authAdmin, deleteDepartment);

export default router;
