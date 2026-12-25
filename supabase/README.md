# SETU SMART ERP — Manual Migration Guide (Phase 2.1)

**Supabase Project ID:** `ogmjtqrykxpqcpaylqjo`  
**Dashboard SQL Editor:** `https://supabase.com/dashboard/project/ogmjtqrykxpqcpaylqjo/sql/new`

> **Important:** Do NOT share database passwords or `service_role` keys. Execute these SQL scripts manually inside your Supabase Dashboard SQL Editor in the exact order listed below.

---

## Step 1 — Run Migrations in Order

Open the **SQL Editor** in Supabase and run each file one by one (click **Run** and confirm `Success` before moving to the next):

1. `supabase/migrations/001_extensions_and_enums.sql`
2. `supabase/migrations/002_core_tables.sql`
3. `supabase/migrations/003_indexes_and_views.sql`
4. `supabase/migrations/004_financial_functions_and_triggers.sql`
5. `supabase/migrations/005_rls_and_storage_policies.sql`

## Step 2 — (Optional) Seed 30 Services & Placeholder Settings

If you want your 30 configurable Setu services and placeholder `business_settings` row created immediately:

- Run `supabase/seed_reference_services.sql`

*(Contains zero real customer data, zero passwords, and zero OTPs.)*

## Step 3 — Create First Owner Account & Link Profile

1. Go to **Authentication → Users → Add user** in Supabase Dashboard and create your Owner email/password login.
2. Copy the newly created user's **UUID** (`auth.users.id`).
3. Run this query once in the SQL Editor (replace placeholders):

```sql
INSERT INTO public.employee_profiles (
  auth_user_id,
  employee_code,
  full_name,
  email,
  phone,
  role,
  active,
  can_reverse_payments,
  can_close_day,
  can_reopen_day,
  can_edit_services,
  can_view_reports,
  can_manage_employees
) VALUES (
  'REPLACE-WITH-AUTH-USER-UUID',
  'EMP-01',
  'Your Full Name',
  'your-email@example.com',
  '98XXXXXXXX',
  'Owner',
  TRUE,
  TRUE,
  TRUE,
  TRUE,
  TRUE,
  TRUE,
  TRUE
);
```

## Step 4 — Verify Everything Installed Cleanly

Run this read-only verification query in the SQL Editor:

```sql
-- 1. Confirm all 20 public tables exist with RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Confirm private storage bucket exists with public = false
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'customer-documents';

-- 3. Confirm views exist
SELECT table_name
FROM information_schema.views
WHERE table_schema = 'public'
ORDER BY table_name;

-- 4. Confirm services count (should be 30 if seed ran)
SELECT COUNT(*) AS service_count FROM public.services;
```

## Next Phase (Do Not Start Yet)
Once you review and approve these migrations and run them on `ogmjtqrykxpqcpaylqjo`, we can move to **Phase 2.2 — Frontend Supabase Connection** (`@supabase/supabase-js` with only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).
