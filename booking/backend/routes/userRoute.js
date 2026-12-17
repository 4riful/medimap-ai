import express from "express";
import {
  getProfile,
  loginUser,
  registerUser,
  updateProfile,
  verifyEmail
} from "../controllers/userController.js";
import authUser from "../middleware/authUser.js";
import upload, { handleMulterError } from "../middleware/multer.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/verify", verifyEmail);

router.get("/get-profile", authUser, getProfile);
router.post("/update-profile", authUser, upload.single("image"), handleMulterError, updateProfile);

export default router;
