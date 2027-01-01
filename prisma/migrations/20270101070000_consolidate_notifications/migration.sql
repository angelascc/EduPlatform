BEGIN;

-- Support both the original schema and databases with the previous changes.
ALTER TABLE "notifications"
  ADD COLUMN IF NOT EXISTS "title" TEXT,
  ADD COLUMN IF NOT EXISTS "message" TEXT,
  ALTER COLUMN "userId" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "authorId" TEXT REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD COLUMN IF NOT EXISTS "channel" TEXT NOT NULL DEFAULT 'PLATFORM',
  ADD COLUMN IF NOT EXISTS "roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE IF NOT EXISTS "notification_reads" (
  "notificationId" INTEGER NOT NULL REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("notificationId", "userId")
);
CREATE INDEX IF NOT EXISTS "notification_reads_userId_idx" ON "notification_reads"("userId");

-- Backfill only unambiguous original authors, preserving any assigned author.
WITH authors AS (
  SELECT n.id, min(a."actorId") AS author
  FROM notifications n
  JOIN audit_logs a ON a.action = n.type
    AND a."entityType" = split_part(n.type, '.', 1)
    AND a."entityId" = n."entityId"::text AND a."createdAt" = n."createdAt"
  JOIN "user" u ON u.id = a."actorId"
  WHERE n."authorId" IS NULL
  GROUP BY n.id HAVING count(DISTINCT a."actorId") = 1
)
UPDATE notifications n SET "authorId" = authors.author
FROM authors WHERE n.id = authors.id;

UPDATE notifications SET roles = ARRAY['user']::TEXT[]
WHERE type = 'notification.created' AND "userId" IS NULL AND cardinality(roles) = 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'notifications'::regclass
                 AND conname = 'notifications_channel_check') THEN
    ALTER TABLE notifications ADD CONSTRAINT notifications_channel_check
      CHECK (channel IN ('PLATFORM', 'EMAIL', 'SMS'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'notifications'::regclass
                 AND conname = 'notifications_audience_check') THEN
    ALTER TABLE notifications ADD CONSTRAINT notifications_audience_check CHECK (
      ("userId" IS NOT NULL AND cardinality(roles) = 0)
      OR ("userId" IS NULL AND type = 'notification.created'
          AND cardinality(roles) > 0 AND roles <@ ARRAY['admin','teacher','user']::TEXT[])
    );
  END IF;
END $$;

COMMIT;
