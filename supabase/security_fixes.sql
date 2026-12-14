-- ====================================================================
-- MESS MATE: SECURITY FIXES & RLS HARDENING MIGRATION
-- Run this in your Supabase Dashboard -> SQL Editor -> Run
-- ====================================================================

-- 1. Enforce user_id NOT NULL on public.user_profiles
DELETE FROM public.user_profiles WHERE user_id IS NULL;
ALTER TABLE public.user_profiles ALTER COLUMN user_id SET NOT NULL;

-- 2. Harden user_profiles RLS policies (strict uid checks, no null fallback)
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;

CREATE POLICY "Users can view own profile" ON public.user_profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile" ON public.user_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Replace is_admin(uuid) with zero-argument is_admin() checking auth.uid()
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN exists(
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid()
  );
END;
$$;

-- 4. Update Admin RLS policies on dishes, monthly_menu, and food_court_items
DROP POLICY IF EXISTS "Admins can insert dishes" ON public.dishes;
CREATE POLICY "Admins can insert dishes" ON public.dishes FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update dishes" ON public.dishes;
CREATE POLICY "Admins can update dishes" ON public.dishes FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete dishes" ON public.dishes;
CREATE POLICY "Admins can delete dishes" ON public.dishes FOR DELETE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert monthly_menu" ON public.monthly_menu;
CREATE POLICY "Admins can insert monthly_menu" ON public.monthly_menu FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update monthly_menu" ON public.monthly_menu;
CREATE POLICY "Admins can update monthly_menu" ON public.monthly_menu FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete monthly_menu" ON public.monthly_menu;
CREATE POLICY "Admins can delete monthly_menu" ON public.monthly_menu FOR DELETE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert food_court_items" ON public.food_court_items;
CREATE POLICY "Admins can insert food_court_items" ON public.food_court_items FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update food_court_items" ON public.food_court_items;
CREATE POLICY "Admins can update food_court_items" ON public.food_court_items FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete food_court_items" ON public.food_court_items;
CREATE POLICY "Admins can delete food_court_items" ON public.food_court_items FOR DELETE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage food_court_items" ON public.food_court_items;

-- 5. Drop deprecated is_admin(uuid)
DROP FUNCTION IF EXISTS public.is_admin(uuid);

-- 6. Harden SECURITY DEFINER functions with SET search_path = public, pg_temp
CREATE OR REPLACE FUNCTION public.validate_college_email_domain()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_domain text;
  domain_allowed boolean;
BEGIN
  user_domain := lower(split_part(new.email, '@', 2));
  
  SELECT exists(
    SELECT 1 FROM public.allowed_college_domains
    WHERE domain = user_domain AND is_active = true
  ) INTO domain_allowed;
  
  -- Fallback safeguard for vitapstudent.ac.in and vitap.ac.in
  IF NOT domain_allowed AND (user_domain = 'vitapstudent.ac.in' OR user_domain = 'vitap.ac.in' OR user_domain = 'student.vitap.ac.in') THEN
    domain_allowed := true;
  END IF;
  
  IF NOT domain_allowed THEN
    RAISE EXCEPTION 'Access Denied: Email domain % is not authorized. Registration is restricted to verified college domains (@vitapstudent.ac.in).', user_domain;
  END IF;
  
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_student()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_domain text;
BEGIN
  user_domain := lower(split_part(new.email, '@', 2));
  
  INSERT INTO public.students (id, email, college_domain, onboarding_completed)
  VALUES (new.id, new.email, user_domain, false)
  ON CONFLICT (id) DO NOTHING;
  
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_aggregate_analytics()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  total_students integer;
  dau_count integer;
  wau_count integer;
  today_date text;
  result json;
BEGIN
  -- Restrict execution to authorized admins
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access Denied: Only authorized administrators may view aggregate campus analytics.';
  END IF;

  today_date := to_char(now(), 'YYYY-MM-DD');

  SELECT count(*) INTO total_students FROM public.students;

  -- Daily Active Users (logged meals today)
  SELECT count(distinct user_id) INTO dau_count 
  FROM public.meal_logs 
  WHERE date_str = today_date;

  -- Weekly Active Users (logged meals in past 7 days)
  SELECT count(distinct user_id) INTO wau_count 
  FROM public.meal_logs 
  WHERE created_at >= (now() - interval '7 days');

  -- Build purely aggregated payload with ZERO student names, emails, or weights
  SELECT json_build_object(
    'total_registered_students', total_students,
    'dau', dau_count,
    'wau', wau_count,
    'today_date', today_date,
    'privacy_guardrail_status', 'Enforced: Zero PII or individual student diary records returned'
  ) INTO result;

  RETURN result;
END;
$$;
