-- Saved filter views for admin pages
CREATE TABLE public.admin_saved_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  page TEXT NOT NULL,
  name TEXT NOT NULL,
  query_string TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_saved_views ENABLE ROW LEVEL SECURITY;

-- Only admins can use saved views, and only their own
CREATE POLICY "Admins can view their own saved views"
ON public.admin_saved_views
FOR SELECT
USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create their own saved views"
ON public.admin_saved_views
FOR INSERT
WITH CHECK (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete their own saved views"
ON public.admin_saved_views
FOR DELETE
USING (auth.uid() = user_id AND public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_admin_saved_views_user_page ON public.admin_saved_views (user_id, page, created_at DESC);