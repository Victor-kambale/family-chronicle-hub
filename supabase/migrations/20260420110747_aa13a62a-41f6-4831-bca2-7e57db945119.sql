-- Add sharing flag
ALTER TABLE public.admin_saved_views
  ADD COLUMN IF NOT EXISTS is_shared BOOLEAN NOT NULL DEFAULT false;

-- Replace SELECT policy: admins can see their own OR any shared view
DROP POLICY IF EXISTS "Admins can view their own saved views" ON public.admin_saved_views;

CREATE POLICY "Admins can view own or shared views"
ON public.admin_saved_views
FOR SELECT
USING (
  public.has_role(auth.uid(), 'admin')
  AND (auth.uid() = user_id OR is_shared = true)
);

-- Allow creators to update sharing (and other fields) on their own views
CREATE POLICY "Admins can update their own saved views"
ON public.admin_saved_views
FOR UPDATE
USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

-- Index helps the shared lookup
CREATE INDEX IF NOT EXISTS idx_admin_saved_views_page_shared
  ON public.admin_saved_views (page, is_shared);