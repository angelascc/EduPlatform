ALTER TABLE "lesson_resources" ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "lesson_resources_one_primary" ON "lesson_resources" ("lessonId") WHERE "isPrimary";
