BEGIN;

ALTER TABLE "purchase_items"
    ADD CONSTRAINT "purchase_items_unit_price_finite"
        CHECK ("unitPrice" <> 'NaN'::numeric);

ALTER TABLE "audit_logs"
    ALTER COLUMN "entityId" TYPE TEXT USING "entityId"::text;

COMMIT;
