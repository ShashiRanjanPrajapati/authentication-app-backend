import bcrypt from "bcryptjs";
import pool from "../db/pool.js";
import type { PublicUser, UserRole, UserStatus } from "../utils/types.js";

export interface ListUsersParams {
  search?: string | undefined;
  role?: string | undefined;
  status?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
}

export interface UpdateUserInput {
  username?: string | undefined;
  role?: UserRole | undefined;
  status?: UserStatus | undefined;
}

export interface ListOtpsParams {
  search?: string | undefined;
  state?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

class AdminService {
  static getDashboardStats = async () => {
    const userStatsQuery = await pool.query<{
      totalUsers: string;
      activeUsers: string;
      suspendedUsers: string;
      adminUsers: string;
    }>(`
      SELECT
        COUNT(*) AS "totalUsers",
        COUNT(*) FILTER (WHERE status = 'active') AS "activeUsers",
        COUNT(*) FILTER (WHERE status = 'suspended') AS "suspendedUsers",
        COUNT(*) FILTER (WHERE role = 'admin') AS "adminUsers"
      FROM "User"
    `);

    const otpStatsQuery = await pool.query<{
      totalOtps: string;
      usedOtps: string;
      activeOtps: string;
      expiredOtps: string;
    }>(`
      SELECT
        COUNT(*) AS "totalOtps",
        COUNT(*) FILTER (WHERE used = TRUE) AS "usedOtps",
        COUNT(*) FILTER (WHERE used = FALSE AND "expiresAt" > NOW()) AS "activeOtps",
        COUNT(*) FILTER (WHERE used = FALSE AND "expiresAt" <= NOW()) AS "expiredOtps"
      FROM "Otp"
    `);

    const signupsByDayQuery = await pool.query<{
      date: string;
      count: string;
    }>(`
      SELECT
        TO_CHAR(DATE_TRUNC('day', "createdAt"), 'YYYY-MM-DD') AS date,
        COUNT(*) AS count
      FROM "User"
      WHERE "createdAt" >= NOW() - INTERVAL '7 days'
      GROUP BY DATE_TRUNC('day', "createdAt")
      ORDER BY DATE_TRUNC('day', "createdAt") ASC
    `);

    const recentUsersQuery = await pool.query<PublicUser>(`
      SELECT id, username, email, role, status, "createdAt", "updatedAt"
      FROM "User"
      ORDER BY "createdAt" DESC
      LIMIT 5
    `);

    const u = userStatsQuery.rows[0];
    const o = otpStatsQuery.rows[0];

    return {
      users: {
        total: Number(u?.totalUsers ?? 0),
        active: Number(u?.activeUsers ?? 0),
        suspended: Number(u?.suspendedUsers ?? 0),
        admins: Number(u?.adminUsers ?? 0),
      },
      otps: {
        total: Number(o?.totalOtps ?? 0),
        used: Number(o?.usedOtps ?? 0),
        active: Number(o?.activeOtps ?? 0),
        expired: Number(o?.expiredOtps ?? 0),
      },
      signupsByDay: signupsByDayQuery.rows.map((r) => ({
        date: r.date,
        count: Number(r.count),
      })),
      recentUsers: recentUsersQuery.rows,
    };
  };

  static listUsers = async (params: ListUsersParams) => {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(50, Math.max(1, params.limit ?? 10));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params.search && params.search.trim()) {
      values.push(`%${params.search.trim()}%`);
      conditions.push(
        `(username ILIKE $${values.length} OR email ILIKE $${values.length})`,
      );
    }

    if (params.role && (params.role === "user" || params.role === "admin")) {
      values.push(params.role);
      conditions.push(`role = $${values.length}`);
    }

    if (
      params.status &&
      (params.status === "active" || params.status === "suspended")
    ) {
      values.push(params.status);
      conditions.push(`status = $${values.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await pool.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM "User" ${whereClause}`,
      values,
    );
    const total = Number(countResult.rows[0]?.total ?? 0);

    const dataValues = [...values, limit, offset];
    const usersResult = await pool.query<PublicUser>(
      `SELECT id, username, email, role, status, "createdAt", "updatedAt"
       FROM "User"
       ${whereClause}
       ORDER BY "createdAt" DESC
       LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
      dataValues,
    );

    return {
      users: usersResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  };

  static createUser = async (input: CreateUserInput): Promise<PublicUser> => {
    const existing = await pool.query(
      `SELECT id FROM "User" WHERE email = $1 LIMIT 1`,
      [input.email],
    );
    if (existing.rows.length > 0) {
      throw new Error("A user with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);
    const result = await pool.query<PublicUser>(
      `INSERT INTO "User" (username, email, password, role, status, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING id, username, email, role, status, "createdAt", "updatedAt"`,
      [input.username, input.email, hashedPassword, input.role, input.status],
    );

    const created = result.rows[0];
    if (!created) {
      throw new Error("Failed to create user");
    }
    return created;
  };

  static updateUser = async (
    id: number,
    input: UpdateUserInput,
  ): Promise<PublicUser> => {
    const sets: string[] = [];
    const values: unknown[] = [];

    if (input.username !== undefined) {
      values.push(input.username);
      sets.push(`username = $${values.length}`);
    }
    if (input.role !== undefined) {
      values.push(input.role);
      sets.push(`role = $${values.length}`);
    }
    if (input.status !== undefined) {
      values.push(input.status);
      sets.push(`status = $${values.length}`);
    }

    if (sets.length === 0) {
      throw new Error("No fields provided to update");
    }

    sets.push(`"updatedAt" = NOW()`);
    values.push(id);

    const result = await pool.query<PublicUser>(
      `UPDATE "User"
       SET ${sets.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, username, email, role, status, "createdAt", "updatedAt"`,
      values,
    );

    const updated = result.rows[0];
    if (!updated) {
      throw new Error("User not found");
    }
    return updated;
  };

  static deleteUser = async (id: number): Promise<void> => {
    const result = await pool.query(
      `DELETE FROM "User" WHERE id = $1 RETURNING id`,
      [id],
    );
    if (result.rows.length === 0) {
      throw new Error("User not found");
    }
  };

  static listOtps = async (params: ListOtpsParams) => {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(50, Math.max(1, params.limit ?? 15));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params.search && params.search.trim()) {
      values.push(`%${params.search.trim()}%`);
      conditions.push(
        `(u.username ILIKE $${values.length} OR u.email ILIKE $${values.length})`,
      );
    }

    if (params.state === "used") {
      conditions.push(`o.used = TRUE`);
    } else if (params.state === "active") {
      conditions.push(`o.used = FALSE AND o."expiresAt" > NOW()`);
    } else if (params.state === "expired") {
      conditions.push(`o.used = FALSE AND o."expiresAt" <= NOW()`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await pool.query<{ total: string }>(
      `SELECT COUNT(*) AS total
       FROM "Otp" o
       JOIN "User" u ON u.id = o."userId"
       ${whereClause}`,
      values,
    );
    const total = Number(countResult.rows[0]?.total ?? 0);

    const dataValues = [...values, limit, offset];
    const otpsResult = await pool.query<{
      id: number;
      userId: number;
      username: string;
      email: string;
      attempts: number;
      used: boolean;
      expiresAt: Date;
      createdAt: Date;
    }>(
      `SELECT
         o.id,
         o."userId",
         u.username,
         u.email,
         o.attempts,
         o.used,
         o."expiresAt",
         o."createdAt"
       FROM "Otp" o
       JOIN "User" u ON u.id = o."userId"
       ${whereClause}
       ORDER BY o."createdAt" DESC
       LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
      dataValues,
    );

    const now = Date.now();
    const logs = otpsResult.rows.map((row) => ({
      ...row,
      state: row.used
        ? "used"
        : new Date(row.expiresAt).getTime() > now
          ? "active"
          : "expired",
    }));

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  };
}

export default AdminService;
