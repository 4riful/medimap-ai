import bcrypt from "bcrypt";
import { v2 as cloudinary } from "cloudinary";
import crypto from "crypto";
import fs from "fs/promises";
import jwt from "jsonwebtoken";
import validator from "validator";

import userModel from "../models/userModel.js";
import sendVerify from "../utils/sendVerifyToken.js";

export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.json({ success: false, message: "Missing details" });
    }
    if (!validator.isEmail(email)) {
      return res.json({ success: false, message: "Invalid e‑mail address" });
    }
    const strong = validator.isStrongPassword(password, {
      minLength: 8,
      minLowercase: 1,
      minUppercase: 1,
      minNumbers: 1,
      minSymbols: 1,
    });
    if (!strong) {
      return res.json({
        success: false,
        message:
          "Password must be 8+ chars incl. upper, lower, number & symbol",
      });
    }
    if (await userModel.findOne({ email })) {
      return res.json({
        success: false,
        message: "This e‑mail is already registered",
      });
    }

    const hashed = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationTokenExp = Date.now() + 1000 * 60 * 60 * 24; // 24h

    await userModel.create({
      name,
      email,
      password: hashed,
      verificationToken,
      verificationTokenExp,
    });

    // Registration succeeds even if the email can't be sent; signing in re-sends the link
    await sendVerify(email, verificationToken);

    return res.json({
      success: true,
      message: "Registration successful. Please check your inbox to verify.",
    });
  } catch (err) {
    console.error("registerUser error:", err);
    return res.json({ success: false, message: "Server error" });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    if (!token)
      return res.json({ success: false, message: "Token missing" });

    const user = await userModel.findOne({
      verificationToken: token,
      verificationTokenExp: { $gt: Date.now() },
    });
    if (!user) {
      return res.json({
        success: false,
        message: "Token invalid or expired",
      });
    }

    user.emailVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExp = undefined;
    await user.save();

    res.json({
      success: true,
      message: "E‑mail verified. You can now log in.",
    });
  } catch (err) {
    console.error("verifyEmail error:", err);
    res.json({ success: false, message: "Server error" });
  }
};

// An unverified account gets a fresh verification link and code "not_verified" instead of a token
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await userModel.findOne({ email }).select("+password +verificationToken +verificationTokenExp");
    if (!user) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    if (!user.emailVerified) {
      const newToken = crypto.randomBytes(32).toString("hex");
      user.verificationToken = newToken;
      user.verificationTokenExp = Date.now() + 1000 * 60 * 60 * 24;
      await user.save();

      await sendVerify(email, newToken);

      return res.json({
        success: false,
        code: "not_verified",
        message: "E‑mail not verified. A new link has been sent.",
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.json({ success: false, message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user._id, role: "user" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.json({ success: true, token });
  } catch (err) {
    console.error("loginUser error:", err);
    res.json({ success: false, message: "Server error" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const userData = await userModel.findById(userId).select("-password");
    res.json({ success: true, userData });
  } catch (error) {
    console.error("getProfile error:", error);
    res.json({ success: false, message: error.message });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, phone, address, dob, gender } = req.body;
    const imageFile = req.file;

    if (!name || !phone || !dob || !gender) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const updateData = { name, phone, dob, gender };
    if (address) {
      try { updateData.address = JSON.parse(address); }
      catch { updateData.address = address; }
    }

    if (imageFile) {
      try {
        const uploadRes = await cloudinary.uploader.upload(imageFile.path, {
          folder: "profile_pics",
          resource_type: "image",
        });

        updateData.image = uploadRes.secure_url;

        // Cloudinary has the image now; drop the local copy multer wrote
        await fs.unlink(imageFile.path);
      } catch (uploadError) {
        console.error("updateProfile image upload error:", uploadError);
        return res.status(500).json({
          success: false,
          message: "Failed to upload image. Please try again."
        });
      }
    }

    const updatedUser = await userModel.findByIdAndUpdate(
      userId,
      updateData,
      { new: true }
    ).select("-password");

    return res.json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser
    });
  } catch (err) {
    console.error("updateProfile error:", err);
    return res.status(500).json({
      success: false,
      message: err.message || "Server error occurred"
    });
  }
};
