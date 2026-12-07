import type { NextFunction, Response } from "express";
import AuthService from "../services/authServices.js";
import { verifyToken } from "../utils/jwt.js";
import type { AuthenticateRequest } from "../utils/types.js";

class AuthMiddleware {
  static authenticate = async (
    req: AuthenticateRequest,
    res: Response,
    next: NextFunction,
  ) => {
    const authHeader = req.header("Authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return res.status(401).json({ message: "no token provided" });
    }
    try {
      const decode = verifyToken(token);
      const revoked = await AuthService.isTokenRevoked(token);
      if (revoked) {
        return res.status(401).json({ message: "Token has been revoked" });
      }
      req.user = decode;
      next();
    } catch {
      return res.status(401).json({ message: "invalid token" });
    }
  };

  static requireAdmin = async (
    req: AuthenticateRequest,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const currentUser = await AuthService.findUserById(req.user.userId);
      if (!currentUser) {
        return res.status(401).json({ message: "User no longer exists" });
      }
      if (currentUser.status === "suspended") {
        return res.status(403).json({ message: "Account is suspended" });
      }
      if (currentUser.role !== "admin") {
        return res.status(403).json({ message: "Admin access required" });
      }
      next();
    } catch (error) {
      return res.status(500).json({ message: "Authorization check failed", error });
    }
  };
}

export default AuthMiddleware;
