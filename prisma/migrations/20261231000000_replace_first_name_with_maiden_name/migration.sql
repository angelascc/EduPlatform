-- Preserve the existing name and lastName values.
ALTER TABLE "user"
    DROP COLUMN "firstName",
    ADD COLUMN "maidenName" TEXT;
