BEGIN;
ALTER TABLE "users" ADD COLUMN "registration_key" VARCHAR(64);
CREATE UNIQUE INDEX "users_registration_key_key" ON "users"("registration_key");
COMMIT;
