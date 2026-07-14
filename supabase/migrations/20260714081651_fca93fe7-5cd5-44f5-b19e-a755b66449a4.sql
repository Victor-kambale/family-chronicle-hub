
CREATE TABLE public.ad_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  width int,
  height int,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_slots TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ad_slots TO authenticated;
GRANT ALL ON public.ad_slots TO service_role;
ALTER TABLE public.ad_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public reads active slots" ON public.ad_slots FOR SELECT USING (is_active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage slots ins" ON public.ad_slots FOR INSERT WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage slots upd" ON public.ad_slots FOR UPDATE USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage slots del" ON public.ad_slots FOR DELETE USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.ad_creatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL REFERENCES public.ad_slots(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  image_url text,
  target_url text NOT NULL,
  country_tier text NOT NULL DEFAULT 'ALL' CHECK (country_tier IN ('T1','T2','T3','ALL')),
  country_codes text[] NOT NULL DEFAULT '{}',
  weight int NOT NULL DEFAULT 1 CHECK (weight >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_creatives_slot_active_idx ON public.ad_creatives(slot_id, is_active);
CREATE INDEX ad_creatives_window_idx ON public.ad_creatives(starts_at, ends_at);
GRANT SELECT ON public.ad_creatives TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ad_creatives TO authenticated;
GRANT ALL ON public.ad_creatives TO service_role;
ALTER TABLE public.ad_creatives ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public reads eligible creatives" ON public.ad_creatives FOR SELECT USING (
  is_active
  AND (starts_at IS NULL OR starts_at <= now())
  AND (ends_at IS NULL OR ends_at >= now())
  OR public.has_role(auth.uid(),'admin')
);
CREATE POLICY "admins manage creatives ins" ON public.ad_creatives FOR INSERT WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage creatives upd" ON public.ad_creatives FOR UPDATE USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage creatives del" ON public.ad_creatives FOR DELETE USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.ad_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creative_id uuid NOT NULL REFERENCES public.ad_creatives(id) ON DELETE CASCADE,
  slot_id uuid NOT NULL REFERENCES public.ad_slots(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('impression','click')),
  viewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id text,
  country_code text,
  path text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_events_creative_type_idx ON public.ad_events(creative_id, event_type, created_at DESC);
CREATE INDEX ad_events_slot_idx ON public.ad_events(slot_id, created_at DESC);
GRANT INSERT ON public.ad_events TO anon, authenticated;
GRANT SELECT, DELETE ON public.ad_events TO authenticated;
GRANT ALL ON public.ad_events TO service_role;
ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can log ad events" ON public.ad_events FOR INSERT WITH CHECK (true);
CREATE POLICY "admins read ad events" ON public.ad_events FOR SELECT USING (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER ad_slots_updated_at BEFORE UPDATE ON public.ad_slots
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER ad_creatives_updated_at BEFORE UPDATE ON public.ad_creatives
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default slots
INSERT INTO public.ad_slots (slug, name, description, width, height) VALUES
  ('dashboard-top',     'Dashboard Top Banner',   'Above the fold on the member dashboard',  970, 90),
  ('video-vault-side',  'Video Vault Sidebar',    'Right rail on the Videos page',           300, 250),
  ('landing-hero',      'Landing Hero',           'Below the hero on the public homepage',   970, 250)
ON CONFLICT (slug) DO NOTHING;
