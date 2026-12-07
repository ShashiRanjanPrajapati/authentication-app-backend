import { type Request } from "express";

export type UserRole = "user" | "admin";
export type UserStatus = "active" | "suspended";

export interface TokenPayload {
  userId: number;
  username: string;
  role: UserRole;
}

export interface AuthenticateRequest extends Request {
  user?: TokenPayload;
}

export interface User {
  id: number;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<User, "password">;

export interface OtpRecord {
  id: number;
  userId: number;
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  used: boolean;
  createdAt: Date;
}
