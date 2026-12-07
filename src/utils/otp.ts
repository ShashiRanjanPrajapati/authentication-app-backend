import { randomInt } from "node:crypto";
import nodemailer from "nodemailer";

export const OTP_EXPIRY_MINUTES = 5;
export const MAX_OTP_ATTEMPTS = 5;

/**
 * Generates a cryptographically secure numeric OTP string.
 */
export const generateOtp = (length = 6): string => {
  const min = 10 ** (length - 1);
  const max = 10 ** length;
  return randomInt(min, max).toString();
};

const createMailTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error(
      "SMTP configuration is missing. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env",
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
};

/**
 * Sends the OTP to the user's email address via SMTP.
 */
export const sendOtpEmail = async (email: string, otp: string): Promise<void> => {
  const transporter = createMailTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from,
    to: email,
    subject: "Your Login OTP Code",
    text: `Your one-time login code is: ${otp}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5;">
        <h2>Login Verification Code</h2>
        <p>Use the following OTP to complete your login:</p>
        <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">${otp}</p>
        <p>This code will expire in ${OTP_EXPIRY_MINUTES} minutes.</p>
      </div>
    `,
  });
};
