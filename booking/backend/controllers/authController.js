import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Admin from "../models/adminModel.js";
import Doctor from "../models/doctorModel.js";

// How long a staff sign-in lasts (any value jsonwebtoken accepts, e.g. "8h", "30m")
const STAFF_TOKEN_EXPIRES_IN = process.env.STAFF_TOKEN_EXPIRES_IN || "8h";

// Compared against when an email is unknown, so a wrong email takes as long as a wrong password
// and response times don't reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

async function passwordMatches(account, password) {
  const ok = await bcrypt.compare(password, account?.password || DUMMY_HASH);
  return Boolean(account) && ok;
}

/**
 * POST /api/auth/login  { email, password }
 *
 * One sign-in for the staff website. The server works out who the account belongs to:
 * the email and password are checked against admins and doctors, and the token issued
 * carries the matching role. If the same email exists as both and the password matches
 * the admin account, admin wins.
 *
 * Response: { success, role: "admin" | "doctor", token }
 * Wrong email or password: 401 with one generic message (never says which part was wrong).
 */
export const staffLogin = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Enter your email and password" });
    }

    const emailMatch = { email: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") };
    const [admin, doctor] = await Promise.all([Admin.findOne(emailMatch), Doctor.findOne(emailMatch)]);

    let role = null;
    let account = null;
    if (await passwordMatches(admin, password)) {
      role = "admin";
      account = admin;
    } else if (await passwordMatches(doctor, password)) {
      role = "doctor";
      account = doctor;
    }

    if (!account) {
      return res.status(401).json({ success: false, message: "Incorrect email or password" });
    }

    const token = jwt.sign({ id: account._id, email: account.email, role }, process.env.JWT_SECRET, {
      expiresIn: STAFF_TOKEN_EXPIRES_IN,
    });
    res.json({ success: true, role, token });
  } catch (error) {
    console.error("staffLogin error:", error);
    res.status(500).json({ success: false, message: "Sign in failed. Please try again." });
  }
};
