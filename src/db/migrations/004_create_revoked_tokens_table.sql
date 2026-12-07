CREATE TABLE IF NOT EXISTS "RevokedToken" (
  id SERIAL PRIMARY KEY,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_revoked_token_expires_at ON "RevokedToken" ("expiresAt");
