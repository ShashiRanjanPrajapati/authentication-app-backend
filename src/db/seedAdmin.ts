import "dotenv/config";
import bcrypt from "bcryptjs";
import pool from "./pool.js";

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const username = process.env.ADMIN_USERNAME || "Super Admin";
  const password = process.env.ADMIN_PASSWORD || "Admin@123456";

  const existing = await pool.query<{ id: number; email: string }>(
    `SELECT id, email FROM "User" WHERE email = $1 LIMIT 1`,
    [email],
  );

  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE "User" SET role = 'admin', status = 'active', "updatedAt" = NOW() WHERE email = $1`,
      [email],
    );
    console.log(`Promoted existing user (${email}) to active admin.`);
  } else {
    const hashedPassword = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO "User" (username, email, password, role, status, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'admin', 'active', NOW(), NOW())`,
      [username, email, hashedPassword],
    );
    console.log(`Created admin user: ${email} (password: ${password})`);
  }
}

seedAdmin()
  .catch((error) => {
    console.error("Failed to seed admin:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
