-- ==============================================================================
-- SOMBS SUPER ADMIN - MILESTONE 2 SCHEMA MIGRATION & SECURITY HARDENING
-- File: supabase/migrations/001_milestone2_schema.sql
-- Description:
--   1. Provisions user_addresses and audit_log tables.
--   2. Enforces RLS & immutability on audit_log (Append-Only).
--   3. Implements BEFORE UPDATE security triggers on profiles and restaurants.
--   4. Exposes administrative RPCs with transaction logging:
--      - admin_set_user_role
--      - admin_review_account
--      - admin_update_commission
-- ==============================================================================

-- 1. Ensure required extensions & types exist
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('customer', 'vendor', 'driver', 'admin', 'support');
  END IF;
END $$;

-- 2. Create missing public.user_addresses table
CREATE TABLE IF NOT EXISTS public.user_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  address_title VARCHAR(100) NOT NULL, -- e.g. "المنزل", "العمل"
  address_line TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_addresses_user ON public.user_addresses(user_id);

-- 3. Create public.audit_log (Append-Only Administrative Log)
CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,                -- e.g. 'user.role_changed', 'restaurant.commission_updated'
  entity_type TEXT NOT NULL,          -- e.g. 'profile', 'restaurant', 'order'
  entity_id TEXT,                     -- Target ID
  before_data JSONB,
  after_data JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_actor ON public.audit_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON public.audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON public.audit_log(created_at DESC);

-- Enable RLS on audit_log: Strictly Read-Only for Admins, no UPDATE or DELETE allowed by anyone
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_log_select_admin" ON public.audit_log;
CREATE POLICY "audit_log_select_admin"
  ON public.audit_log FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );

-- Enforce Append-Only constraint via trigger to reject any UPDATE or DELETE on audit_log
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RAISE EXCEPTION 'Audit log entries are immutable and cannot be updated or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_audit_log_mutation ON public.audit_log;
CREATE TRIGGER trg_prevent_audit_log_mutation
BEFORE UPDATE OR DELETE ON public.audit_log
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 4. Security Definer Helper Functions for Role Checking
CREATE OR REPLACE FUNCTION public.is_admin(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role = 'admin' FROM public.profiles WHERE id = p_uid),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role IN ('admin', 'support') FROM public.profiles WHERE id = p_uid),
    false
  );
$$;

-- 5. Trigger to prevent unauthorized role escalation on public.profiles
CREATE OR REPLACE FUNCTION public.check_profile_role_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If role, is_approved, or is_active is modified
  IF (OLD.role IS DISTINCT FROM NEW.role OR
      OLD.is_approved IS DISTINCT FROM NEW.is_approved OR
      OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    -- Allow direct execution by service_role (when auth.uid() is null in migration/cron)
    IF auth.uid() IS NOT NULL THEN
      IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Unauthorized: Only Super Administrators can alter user roles or approval statuses.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_profile_role_update ON public.profiles;
CREATE TRIGGER trg_check_profile_role_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.check_profile_role_update();

-- 6. Trigger to protect restaurant commission_rate & is_featured
CREATE OR REPLACE FUNCTION public.check_restaurant_security_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.commission_rate IS DISTINCT FROM NEW.commission_rate OR
      OLD.is_featured IS DISTINCT FROM NEW.is_featured) THEN
    IF auth.uid() IS NOT NULL THEN
      IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Unauthorized: Only Super Administrators can alter restaurant commission rate or featured status.';
      END IF;
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_restaurant_security_update ON public.restaurants;
CREATE TRIGGER trg_check_restaurant_security_update
BEFORE UPDATE ON public.restaurants
FOR EACH ROW EXECUTE FUNCTION public.check_restaurant_security_update();

-- ==============================================================================
-- 7. ADMINISTRATIVE RPC FUNCTIONS WITH AUDIT LOGGING
-- ==============================================================================

-- RPC 1: admin_set_user_role
CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  p_user_id UUID,
  p_role TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_profile RECORD;
  v_target_role public.user_role;
BEGIN
  -- Validate caller is admin
  IF v_caller IS NOT NULL AND NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only Super Admins may change user roles.';
  END IF;

  -- Prevent admin from demoting themselves
  IF v_caller = p_user_id THEN
    RAISE EXCEPTION 'Admins cannot change their own administrative role.';
  END IF;

  -- Validate role input
  BEGIN
    v_target_role := p_role::public.user_role;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Invalid role: %', p_role;
  END IF;

  -- Retrieve old state
  SELECT * INTO v_old_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  -- Apply update
  UPDATE public.profiles
  SET role = v_target_role, updated_at = now()
  WHERE id = p_user_id;

  -- Log action
  INSERT INTO public.audit_log (
    actor_id,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data,
    reason
  ) VALUES (
    v_caller,
    'user.role_changed',
    'profile',
    p_user_id::text,
    jsonb_build_object('role', v_old_profile.role),
    jsonb_build_object('role', v_target_role),
    p_reason
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'new_role', v_target_role
  );
END;
$$;

-- RPC 2: admin_review_account
CREATE OR REPLACE FUNCTION public.admin_review_account(
  p_user_id UUID,
  p_approved BOOLEAN,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_profile RECORD;
BEGIN
  IF v_caller IS NOT NULL AND NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only Super Admins may approve or reject accounts.';
  END IF;

  SELECT * INTO v_old_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  UPDATE public.profiles
  SET is_approved = p_approved,
      is_active = p_approved, -- Deactivate if rejected
      updated_at = now()
  WHERE id = p_user_id;

  INSERT INTO public.audit_log (
    actor_id,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data,
    reason
  ) VALUES (
    v_caller,
    CASE WHEN p_approved THEN 'user.account_approved' ELSE 'user.account_rejected' END,
    'profile',
    p_user_id::text,
    jsonb_build_object('is_approved', v_old_profile.is_approved, 'is_active', v_old_profile.is_active),
    jsonb_build_object('is_approved', p_approved, 'is_active', p_approved),
    p_reason
  );

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'is_approved', p_approved
  );
END;
$$;

-- RPC 3: admin_update_commission
CREATE OR REPLACE FUNCTION public.admin_update_commission(
  p_restaurant_id UUID,
  p_rate NUMERIC,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_rate NUMERIC;
BEGIN
  IF v_caller IS NOT NULL AND NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only Super Admins may adjust restaurant commissions.';
  END IF;

  IF p_rate < 0 OR p_rate > 100 THEN
    RAISE EXCEPTION 'Commission rate must be between 0.00 and 100.00 percent.';
  END IF;

  SELECT commission_rate INTO v_old_rate FROM public.restaurants WHERE id = p_restaurant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Restaurant not found.';
  END IF;

  UPDATE public.restaurants
  SET commission_rate = p_rate, updated_at = now()
  WHERE id = p_restaurant_id;

  INSERT INTO public.audit_log (
    actor_id,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data,
    reason
  ) VALUES (
    v_caller,
    'restaurant.commission_updated',
    'restaurant',
    p_restaurant_id::text,
    jsonb_build_object('commission_rate', v_old_rate),
    jsonb_build_object('commission_rate', p_rate),
    p_reason
  );

  RETURN jsonb_build_object(
    'success', true,
    'restaurant_id', p_restaurant_id,
    'new_commission_rate', p_rate
  );
END;
$$;
