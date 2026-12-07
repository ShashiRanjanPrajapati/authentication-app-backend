import bcrypt from "bcryptjs";
import pool from "../db/pool.js";
import AuthService from "./authServices.js";
import { signToken } from "../utils/jwt.js";
import {
  MAX_OTP_ATTEMPTS,
  OTP_EXPIRY_MINUTES,
  generateOtp,
  sendOtpEmail,
} from "../utils/otp.js";
import type { OtpRecord, PublicUser } from "../utils/types.js";

class OtpService {
  static requestLoginOtp = async (email: string): Promise<void> => {
    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      throw new Error("User not found");
    }
    if (user.status === "suspended") {
      throw new Error("Account is suspended. Contact an administrator.");
    }

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `UPDATE "Otp" SET used = TRUE WHERE "userId" = $1 AND used = FALSE`,
        [user.id],
      );
      await client.query(
        `INSERT INTO "Otp" ("userId", "otpHash", "expiresAt")
         VALUES ($1, $2, $3)`,
        [user.id, otpHash, expiresAt],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    await sendOtpEmail(user.email, otp);
  };

  static verifyLoginOtp = async (
    email: string,
    otp: string,
  ): Promise<{ token: string; user: PublicUser }> => {
    const user = await AuthService.findUserByEmail(email);
    if (!user) {
      throw new Error("User not found");
    }
    if (user.status === "suspended") {
      throw new Error("Account is suspended. Contact an administrator.");
    }

    const result = await pool.query<OtpRecord>(
      `SELECT id, "userId", "otpHash", "expiresAt", attempts, used, "createdAt"
       FROM "Otp"
       WHERE "userId" = $1 AND used = FALSE
       ORDER BY "createdAt" DESC
       LIMIT 1`,
      [user.id],
    );

    const record = result.rows[0];
    if (!record) {
      throw new Error("No active OTP found");
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      await pool.query(`UPDATE "Otp" SET used = TRUE WHERE id = $1`, [
        record.id,
      ]);
      throw new Error("OTP has expired");
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await pool.query(`UPDATE "Otp" SET used = TRUE WHERE id = $1`, [
        record.id,
      ]);
      throw new Error("Maximum OTP attempts exceeded");
    }

    const isMatch = await bcrypt.compare(otp, record.otpHash);
    if (!isMatch) {
      await pool.query(
        `UPDATE "Otp" SET attempts = attempts + 1 WHERE id = $1`,
        [record.id],
      );
      throw new Error("Invalid OTP");
    }

    await pool.query(`UPDATE "Otp" SET used = TRUE WHERE id = $1`, [record.id]);

    const token = signToken({
      userId: user.id,
      username: user.username,
      role: user.role,
    });
    const { password: _password, ...publicUser } = user;
    return { token, user: publicUser };
  };
}

export default OtpService;
