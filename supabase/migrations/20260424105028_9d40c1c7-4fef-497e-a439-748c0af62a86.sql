-- Add pinning and usage counter to admin_saved_views
ALTER TABLE public.admin_saved_views
  ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS use_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

-- Atomic increment RPC so any admin can bump usage on shared views they apply
CREATE OR REPLACE FUNCTION public.increment_saved_view_usage(_view_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only admins may bump counters; only on rows they own OR shared rows
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN;
  END IF;
  UPDATE public.admin_saved_views
     SET use_count = use_count + 1,
         last_used_at = now()
   WHERE id = _view_id
     AND (user_id = auth.uid() OR is_shared = true);
END;
$$;

-- Helpful index for the sorted popover
CREATE INDEX IF NOT EXISTS idx_admin_saved_views_page_usage
  ON public.admin_saved_views (page, use_count DESC, created_at DESC);