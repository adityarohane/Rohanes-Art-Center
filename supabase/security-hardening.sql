-- Rohane's Art Center — production security hardening
-- Run once in the Supabase SQL Editor for the live project.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'Pending confirmation';

-- The server uses the service-role client for profile administration. Keeping
-- UPDATE closed to public/authenticated clients prevents self-promotion to admin.
