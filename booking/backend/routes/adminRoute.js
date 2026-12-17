import express from "express";
import {
  registerAdmin,
  addDoctor,
  allDoctors,
  adminDashboard,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  createUser,
  deleteDoctor,
  updateDoctor
} from "../controllers/adminController.js";
import authAdmin from "../middleware/authAdmin.js";
import upload from "../middleware/multer.js";

const router = express.Router();

// One-time bootstrap; admins sign in through POST /api/auth/login
router.post("/register", registerAdmin);

router.post("/add-doctor", authAdmin, upload.single("image"), addDoctor);
router.get("/all-doctors", authAdmin, allDoctors);
router.put("/edit-doctor/:id", authAdmin, upload.single("image"), updateDoctor);
router.delete("/delete-doctor/:id", authAdmin, deleteDoctor);

router.get("/dashboard", authAdmin, adminDashboard);

router.get("/users", authAdmin, getUsers);
router.get("/users/:id", authAdmin, getUserById);
router.post("/users", authAdmin, upload.single("image"), createUser);
router.put("/users/:id", authAdmin, upload.single("image"), updateUser);
router.delete("/users/:id", authAdmin, deleteUser);

export default router;
