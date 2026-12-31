-- Add optional profile fields to existing users.
ALTER TABLE "user"
    ADD COLUMN "username" TEXT,
    ADD COLUMN "firstName" TEXT,
    ADD COLUMN "lastName" TEXT,
    ADD COLUMN "birthday" DATE,
    ADD COLUMN "jobTitle" TEXT,
    ADD COLUMN "bio" TEXT,
    ADD COLUMN "linkedin" TEXT,
    ADD COLUMN "instagram" TEXT,
    ADD COLUMN "facebook" TEXT,
    ADD COLUMN "github" TEXT;

CREATE UNIQUE INDEX "user_username_key" ON "user"("username");
