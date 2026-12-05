CREATE TABLE "MediaAsset" (
  "name" TEXT NOT NULL PRIMARY KEY,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MediaAsset_size" CHECK (octet_length("data") BETWEEN 1 AND 2097152)
);

ALTER TABLE "MediaAsset" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "MediaAsset" FROM PUBLIC;
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE "MediaAsset" FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
