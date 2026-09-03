-- Security hardening: keep public PostgREST roles away from application data.
-- Prisma and the Supabase service role remain able to operate as before.
DO $$
DECLARE
  table_record record;
BEGIN
  FOR table_record IN
    SELECT format('%I.%I', schemaname, tablename) AS qualified_name
    FROM pg_catalog.pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE 'ALTER TABLE ' || table_record.qualified_name || ' ENABLE ROW LEVEL SECURITY';
  END LOOP;
END
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;