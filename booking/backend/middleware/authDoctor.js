import { extractToken, verifyToken } from "../utils/token.js";

const authDoctor = (req, res, next) => {
  try {
    const token = extractToken(req, ["dtoken", "authorization"]);
    if (!token) {
      return res.status(401).json({ success: false, message: "Not Authorized, token missing" });
    }
    const decoded = verifyToken(token, "doctor");
    // Controllers read the doctor id as req.doctor.id, req.doctor._id or req.docId
    req.doctor = { ...decoded, _id: decoded.id };
    req.docId = decoded.id;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Not Authorized, invalid token" });
  }
};

export default authDoctor;
