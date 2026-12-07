import AuthService from "../services/authServices.js";
import OtpService from "../services/otpServices.js";
import type { Request, Response } from "express";
import type { AuthenticateRequest } from "../utils/types.js";

class AuthController {
  static signup = async (req: Request, res: Response) => {
    try {
      const { username, email, password } = req.body ?? {};
      if (!username || !email || !password)
        return res
          .status(400)
          .json({ message: "Please provide all the required fields" });

      const exitingUser = await AuthService.findUserByEmail(email);
      if (exitingUser)
        return res.status(400).json({ message: "user has already registered" });
      const user = await AuthService.registerUser(username, email, password);
      return res
        .status(201)
        .json({ message: "user created successfully", user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "registration failed";
      res.status(400).json({ message });
    }
  };

  static login = async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Please provide email and password" });
      }
      const { token, user } = await AuthService.loginUser(email, password);
      return res.status(200).json({ token, user });
    } catch (error) {
      const message = error instanceof Error ? error.message : "login failed";
      res.status(400).json({ message });
    }
  };

  static requestOtp = async (req: Request, res: Response) => {
    try {
      const { email } = req.body ?? {};
      if (!email || typeof email !== "string") {
        return res.status(400).json({ message: "Please provide a valid email" });
      }
      await OtpService.requestLoginOtp(email);
      return res.status(200).json({ message: "OTP sent successfully" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to send OTP";
      return res.status(400).json({ message });
    }
  };

  static verifyOtp = async (req: Request, res: Response) => {
    try {
      const { email, otp } = req.body ?? {};
      if (!email || !otp || typeof email !== "string" || typeof otp !== "string") {
        return res
          .status(400)
          .json({ message: "Please provide email and otp" });
      }
      const { token, user } = await OtpService.verifyLoginOtp(email, otp);
      return res.status(200).json({ token, user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "OTP verification failed";
      return res.status(400).json({ message });
    }
  };

  static me = async (req: AuthenticateRequest, res: Response) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const user = await AuthService.findUserById(req.user.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      return res.status(200).json({ user });
    } catch (error) {
      return res.status(500).json({ message: "internal server error", error });
    }
  };

  static logout = async (req: AuthenticateRequest, res: Response) => {
    try {
      const authHeader = req.header("Authorization");
      const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
      if (!token) {
        return res.status(401).json({ message: "no token provided" });
      }
      await AuthService.logoutUser(token);
      return res.status(200).json({ message: "Logged out successfully" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Logout failed";
      return res.status(500).json({ message });
    }
  };

  static getUserById = async (req: AuthenticateRequest, res: Response) => {
    try {
      const user = req.user;

      const userId = req.params.id;
      if (typeof userId !== "string") {
        return res.status(400).json({ message: "Invalid user id" });
      }
      const parsedId = Number.parseInt(userId, 10);
      if (Number.isNaN(parsedId)) {
        return res.status(400).json({ message: "Invalid user id" });
      }
      const foundUser = await AuthService.findUserById(parsedId);
      if (!foundUser)
        return res.status(404).json({ message: "user not found with this id" });

      return res.status(200).json({ foundUser: foundUser, user: user });
    } catch (error) {
      res.status(500).json({ message: "internal server error", error });
    }
  };
}
export default AuthController;
