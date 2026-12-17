import { extractToken, verifyToken } from "../utils/token.js";

const authUser = (req, res, next) => {
  try {
    const token = extractToken(req, ["token", "authorization"]);
    if (!token) {
      return res.status(401).json({ success: false, message: "Token missing" });
    }
    req.user = verifyToken(token, "user");
    next();
  } catch {
    res.status(401).json({ success: false, message: "Invalid / expired token" });
  }
};

export default authUser;
