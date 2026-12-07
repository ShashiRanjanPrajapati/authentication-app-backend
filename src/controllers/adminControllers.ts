import type { Response } from "express";
import AdminService from "../services/adminServices.js";
import type { AuthenticateRequest, UserRole, UserStatus } from "../utils/types.js";

class AdminController {
  static getStats = async (_req: AuthenticateRequest, res: Response) => {
    try {
      const stats = await AdminService.getDashboardStats();
      return res.status(200).json(stats);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch dashboard stats";
      return res.status(500).json({ message });
    }
  };

  static listUsers = async (req: AuthenticateRequest, res: Response) => {
    try {
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const role = typeof req.query.role === "string" ? req.query.role : undefined;
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const page =
        typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
      const limit =
        typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 10;

      const data = await AdminService.listUsers({
        search,
        role,
        status,
        page: Number.isNaN(page) ? 1 : page,
        limit: Number.isNaN(limit) ? 10 : limit,
      });

      return res.status(200).json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch users";
      return res.status(500).json({ message });
    }
  };

  static createUser = async (req: AuthenticateRequest, res: Response) => {
    try {
      const { username, email, password, role = "user", status = "active" } =
        req.body ?? {};

      if (!username || !email || !password) {
        return res
          .status(400)
          .json({ message: "Username, email, and password are required" });
      }
      if (role !== "user" && role !== "admin") {
        return res.status(400).json({ message: "Invalid role" });
      }
      if (status !== "active" && status !== "suspended") {
        return res.status(400).json({ message: "Invalid status" });
      }

      const user = await AdminService.createUser({
        username: String(username).trim(),
        email: String(email).trim().toLowerCase(),
        password: String(password),
        role: role as UserRole,
        status: status as UserStatus,
      });

      return res.status(201).json({ message: "User created successfully", user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create user";
      return res.status(400).json({ message });
    }
  };

  static updateUser = async (req: AuthenticateRequest, res: Response) => {
    try {
      const idParam = req.params.id;
      const parsedId =
        typeof idParam === "string" ? Number.parseInt(idParam, 10) : Number.NaN;
      if (Number.isNaN(parsedId)) {
        return res.status(400).json({ message: "Invalid user id" });
      }

      const { username, role, status } = req.body ?? {};

      if (role !== undefined && role !== "user" && role !== "admin") {
        return res.status(400).json({ message: "Invalid role" });
      }
      if (status !== undefined && status !== "active" && status !== "suspended") {
        return res.status(400).json({ message: "Invalid status" });
      }

      if (req.user?.userId === parsedId) {
        if (role && role !== "admin") {
          return res
            .status(400)
            .json({ message: "You cannot demote your own admin role" });
        }
        if (status && status === "suspended") {
          return res
            .status(400)
            .json({ message: "You cannot suspend your own account" });
        }
      }

      const user = await AdminService.updateUser(parsedId, {
        username: username !== undefined ? String(username).trim() : undefined,
        role: role as UserRole | undefined,
        status: status as UserStatus | undefined,
      });

      return res.status(200).json({ message: "User updated successfully", user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update user";
      return res.status(400).json({ message });
    }
  };

  static deleteUser = async (req: AuthenticateRequest, res: Response) => {
    try {
      const idParam = req.params.id;
      const parsedId =
        typeof idParam === "string" ? Number.parseInt(idParam, 10) : Number.NaN;
      if (Number.isNaN(parsedId)) {
        return res.status(400).json({ message: "Invalid user id" });
      }

      if (req.user?.userId === parsedId) {
        return res
          .status(400)
          .json({ message: "You cannot delete your own account" });
      }

      await AdminService.deleteUser(parsedId);
      return res.status(200).json({ message: "User deleted successfully" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete user";
      return res.status(400).json({ message });
    }
  };

  static listOtps = async (req: AuthenticateRequest, res: Response) => {
    try {
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const state = typeof req.query.state === "string" ? req.query.state : undefined;
      const page =
        typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
      const limit =
        typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 15;

      const data = await AdminService.listOtps({
        search,
        state,
        page: Number.isNaN(page) ? 1 : page,
        limit: Number.isNaN(limit) ? 15 : limit,
      });

      return res.status(200).json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch OTP logs";
      return res.status(500).json({ message });
    }
  };
}

export default AdminController;
