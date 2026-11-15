-- READ-ONLY audit queries. Run in the Supabase SQL Editor; none of these change anything.
-- 1) Existing profiles table: columns (inspect before touching it).
select column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = 'profiles' order by ordinal_position;
-- 2) Which public tables have Row Level Security enabled? Every user-owned table must show true.
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by c.relname;
-- 3) All policies (look for qual / with_check containing auth.uid()).
select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public' order by tablename, policyname;
-- 4) Tables with RLS enabled but NO policy (nobody can read them) and tables with NO RLS (everybody with the anon key can).
select c.relname as table_name,
 c.relrowsecurity as rls_enabled,
 (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policy_count
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by rls_enabled, policy_count, c.relname;
-- 5) What can the anon (logged-out) role touch? Should be empty for user-owned tables.
select table_name, privilege_type from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' order by table_name, privilege_type;
-- 6) Manual isolation test: sign in as user A, create a task; sign in as user B and confirm it is not visible,
--    and that updating/deleting A's row id from B's session affects 0 rows.
