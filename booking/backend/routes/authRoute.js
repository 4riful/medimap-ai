import express from "express";
import { staffLogin } from "../controllers/authController.js";

const router = express.Router();

// One sign-in for admins and doctors; the server detects the role
router.post("/login", staffLogin);

export default router;
