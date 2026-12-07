import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../db/pool.js";
import { signToken } from "../utils/jwt.js";
import type { PublicUser, User } from "../utils/types.js";

class AuthService {
  static registerUser = async (
    username: string,
    email: string,
    password: string,
  ): Promise<PublicUser> => {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query<PublicUser>(
      `INSERT INTO "User" (username, email, password, role, status, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'user', 'active', NOW(), NOW())
       RETURNING id, username, email, role, status, "createdAt", "updatedAt"`,
      [username, email, hashedPassword],
    );
    const user = result.rows[0];
    if (!user) {
      throw new Error("Failed to create user");
    }
    return user;
  };

  static findUserById = async (id: number): Promise<PublicUser | null> => {
    const result = await pool.query<PublicUser>(
      `SELECT id, username, email, role, status, "createdAt", "updatedAt"
       FROM "User"
       WHERE id = $1
       LIMIT 1`,
      [id],
    );
    return result.rows[0] ?? null;
  };

  static findUserByEmail = async (email: string): Promise<User | null> => {
    const result = await pool.query<User>(
      `SELECT id, username, email, password, role, status, "createdAt", "updatedAt"
       FROM "User"
       WHERE email = $1
       LIMIT 1`,
      [email],
    );
    return result.rows[0] ?? null;
  };

  static loginUser = async (email: string, password: string) => {
    const user = await this.findUserByEmail(email);

    if (!user) throw new Error("User not found");
    if (user.status === "suspended") {
      throw new Error("Account is suspended. Contact an administrator.");
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error("Invalid Password");

    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });

    const { password: _password, ...publicUser } = user;
    return { token, user: publicUser };
  };

  static hashToken = (token: string): string => {
    return crypto.createHash("sha256").update(token).digest("hex");
  };

  static isTokenRevoked = async (token: string): Promise<boolean> => {
    const tokenHash = this.hashToken(token);
    const result = await pool.query<{ id: number }>(
      `SELECT id FROM "RevokedToken" WHERE "tokenHash" = $1 AND "expiresAt" > NOW() LIMIT 1`,
      [tokenHash],
    );
    return result.rows.length > 0;
  };

  static logoutUser = async (token: string): Promise<void> => {
    const tokenHash = this.hashToken(token);
    const decoded = jwt.decode(token) as { exp?: number } | null;
    const expiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO "RevokedToken" ("tokenHash", "expiresAt")
       VALUES ($1, $2)
       ON CONFLICT ("tokenHash") DO NOTHING`,
      [tokenHash, expiresAt],
    );

    // Opportunistically prune expired revoked tokens
    await pool.query(`DELETE FROM "RevokedToken" WHERE "expiresAt" <= NOW()`);
  };
}

export default AuthService;
