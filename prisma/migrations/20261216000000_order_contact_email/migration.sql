ALTER TABLE "Order" ADD COLUMN "customerPhone" TEXT;
ALTER TABLE "Settings" ADD COLUMN "heroImageUrl" TEXT;
CREATE TABLE "OrderEmail" (
  "orderId" TEXT NOT NULL PRIMARY KEY REFERENCES "Order"("id") ON DELETE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "attemptedAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "errorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrderEmail_status" CHECK ("status" IN ('pending', 'sending', 'sent', 'failed'))
);
ALTER TABLE "OrderEmail" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "OrderEmail" FROM PUBLIC;
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE "OrderEmail" FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
