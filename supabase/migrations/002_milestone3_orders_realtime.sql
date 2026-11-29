-- ==============================================================================
-- SOMBS SUPER ADMIN - MILESTONE 3: ORDERS, REALTIME & ADMINISTRATIVE RPCs
-- File: supabase/migrations/002_milestone3_orders_realtime.sql
-- Description:
--   1. Ensures orders, order_items, and order_status_history schemas exist.
--   2. Enables Supabase Realtime publication on public.orders.
--   3. Provisions administrative RPC functions with audit logging:
--      - admin_update_order_status
--      - admin_assign_order_driver
--      - admin_confirm_order_payment
--   4. Configures RLS policies for admin and support staff.
-- ==============================================================================

-- 1. Enums Verification
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM (
      'pending', 'accepted', 'preparing', 'ready_for_pickup',
      'out_for_delivery', 'delivered', 'cancelled', 'rejected', 'no_driver_found'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE public.payment_method AS ENUM ('cash_on_delivery');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status') THEN
    CREATE TYPE public.payment_status AS ENUM ('pending', 'collected');
  END IF;
END $$;

-- 2. Core Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(50) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id),
  driver_id UUID REFERENCES public.profiles(id),
  address_id UUID NOT NULL REFERENCES public.user_addresses(id),
  coupon_id UUID REFERENCES public.coupons(id) ON DELETE SET NULL,

  subtotal_amount NUMERIC(10,2) NOT NULL CHECK (subtotal_amount >= 0),
  platform_commission_amount NUMERIC(10,2) NOT NULL CHECK (platform_commission_amount >= 0),
  delivery_base_fee NUMERIC(10,2) NOT NULL DEFAULT 5.00,
  delivery_distance_km NUMERIC(6,2),
  delivery_rate_per_km NUMERIC(10,2) NOT NULL DEFAULT 1.50,
  delivery_fee_amount NUMERIC(10,2) NOT NULL CHECK (delivery_fee_amount >= 0),
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),

  payment_method public.payment_method NOT NULL DEFAULT 'cash_on_delivery',
  payment_status public.payment_status NOT NULL DEFAULT 'pending',
  status public.order_status NOT NULL DEFAULT 'pending',

  note TEXT,
  driver_accept_deadline TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for Live Board & Archive performance
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON public.orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_driver ON public.orders(driver_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_archive ON public.orders(restaurant_id, status)
  WHERE status IN ('delivered', 'cancelled', 'rejected', 'no_driver_found');

-- 3. Order Items Snapshot Table
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  item_image_url TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
  total_price NUMERIC(10,2) NOT NULL CHECK (total_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- 4. Order Status History Table
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status public.order_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history(order_id);

-- 5. Enable Supabase Realtime on orders
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Fallback if publication does not exist in local dev
  NULL;
END $$;

-- 6. Row Level Security Policies
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Admins & Support Staff have read & update access to orders
DROP POLICY IF EXISTS "orders_staff_select" ON public.orders;
CREATE POLICY "orders_staff_select"
  ON public.orders FOR SELECT
  USING (
    public.is_staff(auth.uid()) OR user_id = auth.uid() OR driver_id = auth.uid()
  );

DROP POLICY IF EXISTS "order_items_select" ON public.order_items;
CREATE POLICY "order_items_select"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_items.order_id
        AND (public.is_staff(auth.uid()) OR orders.user_id = auth.uid() OR orders.driver_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "order_history_select" ON public.order_status_history;
CREATE POLICY "order_history_select"
  ON public.order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_status_history.order_id
        AND (public.is_staff(auth.uid()) OR orders.user_id = auth.uid() OR orders.driver_id = auth.uid())
    )
  );

-- ==============================================================================
-- 7. ADMINISTRATIVE RPC FUNCTIONS
-- ==============================================================================

-- RPC 1: admin_update_order_status
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id UUID,
  p_next_status TEXT,
  p_reason TEXT DEFAULT NULL,
  p_is_force_override BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_order RECORD;
  v_target_status public.order_status;
  v_is_valid BOOLEAN := false;
BEGIN
  -- Authenticate staff
  IF v_caller IS NOT NULL AND NOT public.is_staff(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only platform administrators or support staff may alter order statuses.';
  END IF;

  -- Cast to order_status enum
  BEGIN
    v_target_status := p_next_status::public.order_status;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Invalid order status: %', p_next_status;
  END IF;

  -- Fetch current order
  SELECT * INTO v_old_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  -- Validate state machine unless super admin force override
  IF p_is_force_override THEN
    IF v_caller IS NOT NULL AND NOT public.is_admin(v_caller) THEN
      RAISE EXCEPTION 'Force override is strictly restricted to Super Administrators.';
    END IF;
    IF p_reason IS NULL OR length(trim(p_reason)) < 3 THEN
      RAISE EXCEPTION 'A mandatory justification reason (at least 3 characters) is required for force override.';
    END IF;
    v_is_valid := true;
  ELSE
    -- Allowed standard transitions:
    -- pending -> accepted, rejected, cancelled
    -- accepted -> preparing, cancelled
    -- preparing -> ready_for_pickup, cancelled, no_driver_found
    -- ready_for_pickup -> out_for_delivery, cancelled, no_driver_found
    -- out_for_delivery -> delivered, cancelled
    -- no_driver_found -> ready_for_pickup, cancelled
    IF v_old_order.status = 'pending' AND v_target_status IN ('accepted', 'rejected', 'cancelled') THEN
      v_is_valid := true;
    ELSIF v_old_order.status = 'accepted' AND v_target_status IN ('preparing', 'cancelled') THEN
      v_is_valid := true;
    ELSIF v_old_order.status = 'preparing' AND v_target_status IN ('ready_for_pickup', 'cancelled', 'no_driver_found') THEN
      v_is_valid := true;
    ELSIF v_old_order.status = 'ready_for_pickup' AND v_target_status IN ('out_for_delivery', 'cancelled', 'no_driver_found') THEN
      v_is_valid := true;
    ELSIF v_old_order.status = 'out_for_delivery' AND v_target_status IN ('delivered', 'cancelled') THEN
      v_is_valid := true;
    ELSIF v_old_order.status = 'no_driver_found' AND v_target_status IN ('ready_for_pickup', 'cancelled') THEN
      v_is_valid := true;
    END IF;

    IF NOT v_is_valid THEN
      RAISE EXCEPTION 'Invalid status transition from "%" to "%".', v_old_order.status, v_target_status;
    END IF;

    -- Mandatory reason on cancellation or rejection
    IF v_target_status IN ('cancelled', 'rejected') AND (p_reason IS NULL OR length(trim(p_reason)) < 3) THEN
      RAISE EXCEPTION 'A valid reason is mandatory when cancelling or rejecting an order.';
    END IF;
  END IF;

  -- Apply status update
  UPDATE public.orders
  SET status = v_target_status,
      updated_at = now()
  WHERE id = p_order_id;

  -- Insert history record
  INSERT INTO public.order_status_history (
    order_id,
    status,
    changed_by,
    reason,
    changed_at
  ) VALUES (
    p_order_id,
    v_target_status,
    v_caller,
    p_reason,
    now()
  );

  -- Insert audit log entry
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
    'order.status_changed',
    'order',
    p_order_id::text,
    jsonb_build_object('status', v_old_order.status),
    jsonb_build_object('status', v_target_status, 'is_force_override', p_is_force_override),
    p_reason
  );

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'new_status', v_target_status
  );
END;
$$;

-- RPC 2: admin_assign_order_driver
CREATE OR REPLACE FUNCTION public.admin_assign_order_driver(
  p_order_id UUID,
  p_driver_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_order RECORD;
  v_driver RECORD;
BEGIN
  IF v_caller IS NOT NULL AND NOT public.is_staff(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only staff may assign delivery drivers.';
  END IF;

  SELECT * INTO v_old_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  SELECT * INTO v_driver FROM public.profiles WHERE id = p_driver_id AND role = 'driver';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Courier/driver profile not found.';
  END IF;

  UPDATE public.orders
  SET driver_id = p_driver_id,
      updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (
    order_id,
    status,
    changed_by,
    reason,
    changed_at
  ) VALUES (
    p_order_id,
    v_old_order.status,
    v_caller,
    COALESCE(p_reason, 'Driver assigned: ' || v_driver.full_name),
    now()
  );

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
    'order.driver_assigned',
    'order',
    p_order_id::text,
    jsonb_build_object('driver_id', v_old_order.driver_id),
    jsonb_build_object('driver_id', p_driver_id, 'driver_name', v_driver.full_name),
    p_reason
  );

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'driver_id', p_driver_id
  );
END;
$$;

-- RPC 3: admin_confirm_order_payment (Super Admin only)
CREATE OR REPLACE FUNCTION public.admin_confirm_order_payment(
  p_order_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_old_order RECORD;
BEGIN
  IF v_caller IS NOT NULL AND NOT public.is_admin(v_caller) THEN
    RAISE EXCEPTION 'Access Denied: Only Super Administrators may confirm cash collection.';
  END IF;

  SELECT * INTO v_old_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  UPDATE public.orders
  SET payment_status = 'collected',
      updated_at = now()
  WHERE id = p_order_id;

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
    'order.payment_collected',
    'order',
    p_order_id::text,
    jsonb_build_object('payment_status', v_old_order.payment_status),
    jsonb_build_object('payment_status', 'collected'),
    'Cash collection confirmed by Super Admin.'
  );

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'payment_status', 'collected'
  );
END;
$$;
