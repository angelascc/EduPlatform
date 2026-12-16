-- AlterTable
ALTER TABLE "purchases" ADD COLUMN     "requestKey" TEXT;

-- AlterTable
ALTER TABLE "purchase_items" ADD COLUMN     "membershipDurationDays" INTEGER;

UPDATE "purchase_items" AS item
SET "membershipDurationDays" = plan."durationDays"
FROM "membership_plans" AS plan
WHERE item."membershipPlanId" = plan."id";

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_userId_id_idx" ON "notifications"("userId", "id");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_id_idx" ON "audit_logs"("actorId", "id");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_id_idx" ON "audit_logs"("entityType", "entityId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_userId_requestKey_key" ON "purchases"("userId", "requestKey");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
