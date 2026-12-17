import { extractToken, verifyToken } from "../utils/token.js";

const authAdmin = (req, res, next) => {
  try {
    const token = extractToken(req, ["atoken", "authorization"]);
    if (!token) {
      return res.status(401).json({ success: false, message: "Not Authorized, token missing" });
    }
    req.admin = verifyToken(token, "admin");
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Not Authorized, invalid token" });
  }
};

export default authAdmin;
