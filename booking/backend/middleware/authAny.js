import { extractToken, verifyToken } from "../utils/token.js";

// Accepts a token from any signed-in role (user, doctor or admin); the route decides what that role may do
export default function authAny(req, res, next) {
  try {
    const token = extractToken(req, ["authorization", "token", "dtoken", "atoken"]);
    if (!token) return res.status(401).json({ success: false, message: "Not Authorized, token missing" });

    const decoded = verifyToken(token);
    if (!["user", "doctor", "admin"].includes(decoded.role)) {
      return res.status(401).json({ success: false, message: "Not Authorized, invalid token" });
    }
    req.auth = { id: String(decoded.id), role: decoded.role };
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Not Authorized, invalid token" });
  }
}
