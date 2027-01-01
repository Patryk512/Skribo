BEGIN;
CREATE TABLE "login_limits" (
  "key" VARCHAR(64) PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "login_limits_expires_at_idx" ON "login_limits"("expires_at");
COMMIT;
