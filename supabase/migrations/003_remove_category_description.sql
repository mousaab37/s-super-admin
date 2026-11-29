-- ==============================================================================
-- SOMBS SUPER ADMIN - REMOVE CATEGORY DESCRIPTION MIGRATION
-- File: supabase/migrations/003_remove_category_description.sql
-- Description:
--   Removes the category_description column from public.categories table.
--   Categories now only require category_name and optional image_url.
-- ==============================================================================

ALTER TABLE public.categories DROP COLUMN IF EXISTS category_description;
