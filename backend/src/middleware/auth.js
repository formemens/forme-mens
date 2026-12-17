
import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function protect(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.split(" ")[1]
      : null;

    if (!token) {
      return res.status(401).json({
        message: "Please log in first"
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id).select("-password");

    if (!req.user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
}

export function adminOnly(req, res, next) {
  const savedKey = process.env.ADMIN_KEY?.trim();
  const receivedKey = String(req.headers["x-admin-key"] || "").trim();

  if (!savedKey || !receivedKey || receivedKey !== savedKey) {
    return res.status(403).json({
      message: "Admin access denied"
    });
  }

  next();
}
