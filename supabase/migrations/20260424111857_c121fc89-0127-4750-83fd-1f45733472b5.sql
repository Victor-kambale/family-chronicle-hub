-- Add is_public flag to admin_saved_views (separate from is_shared which now means "share with all admins")
ALTER TABLE public.admin_saved_views
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

-- Index to speed lookups by page + popularity (already used by SavedViews fetch)
CREATE INDEX IF NOT EXISTS idx_admin_saved_views_page_use
  ON public.admin_saved_views (page, use_count DESC, created_at DESC);

-- Index on activity_logs for audit lookups by target
CREATE INDEX IF NOT EXISTS idx_activity_logs_target
  ON public.activity_logs (target_type, target_id, created_at DESC);

-- Update SELECT policy to also surface public views to any signed-in user (not just admins)
DROP POLICY IF EXISTS "Admins can view own or shared views" ON public.admin_saved_views;

CREATE POLICY "View own, shared with admins, or public views"
  ON public.admin_saved_views
  FOR SELECT
  USING (
    -- Owner always sees their own
    auth.uid() = user_id
    -- Admins see anything shared with admins
    OR (has_role(auth.uid(), 'admin'::app_role) AND is_shared = true)
    -- Anyone signed in can see explicitly public views
    OR (auth.uid() IS NOT NULL AND is_public = true)
  );