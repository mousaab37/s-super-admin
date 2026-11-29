-- ==============================================================================
-- SOMBS SUPER ADMIN - CREATE OFFERS & BANNERS TABLE
-- File: supabase/migrations/004_create_offers_table.sql
-- Description:
--   Creates the public.offers table to store promotional banners for the client app.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(150) NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL,
  restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  badge_text VARCHAR(50),
  target_type VARCHAR(50) DEFAULT 'general', -- 'general', 'restaurant', 'category'
  is_active BOOLEAN NOT NULL DEFAULT true,
  start_date TIMESTAMPTZ DEFAULT now(),
  end_date TIMESTAMPTZ,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_offers_is_active ON public.offers(is_active);
CREATE INDEX IF NOT EXISTS idx_offers_display_order ON public.offers(display_order);

-- Enable RLS
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;

-- Allow public read access (for client apps)
DROP POLICY IF EXISTS "offers_select_all" ON public.offers;
CREATE POLICY "offers_select_all" ON public.offers
  FOR SELECT
  USING (true);

-- Allow authenticated admins to insert, update, delete
DROP POLICY IF EXISTS "offers_admin_all" ON public.offers;
CREATE POLICY "offers_admin_all" ON public.offers
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );
