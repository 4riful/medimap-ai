import jwt from "jsonwebtoken";

// Returns the token from the first header in `sources` that has one. "authorization" is read
// as "Bearer <token>"; the other headers (token, atoken, dtoken) carry the bare token.
export const extractToken = (req, sources = []) => {
  for (const source of sources) {
    if (req.headers[source]) {
      if (source === "authorization") {
        const parts = req.headers.authorization.split(" ");
        if (parts.length === 2) {
          return parts[1];
        }
      } else {
        return req.headers[source];
      }
    }
  }
  return null;
};

// Throws if the token is invalid or expired, or (when expectedRole is given) issued for another role
export const verifyToken = (token, expectedRole = null) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  if (expectedRole && decoded.role !== expectedRole) {
    throw new Error(`Not Authorized, expected ${expectedRole} role`);
  }
  return decoded;
};
