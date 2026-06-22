
-- 1) monetization_config (admin-controlled base rate)
CREATE TABLE public.monetization_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_rate_per_view numeric(10,6) NOT NULL DEFAULT 0.001,
  currency text NOT NULL DEFAULT 'USD',
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.monetization_config TO anon, authenticated;
GRANT ALL ON public.monetization_config TO service_role;
ALTER TABLE public.monetization_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can read rate" ON public.monetization_config FOR SELECT USING (true);
CREATE POLICY "admins manage rate" ON public.monetization_config FOR ALL
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER monetization_config_updated BEFORE UPDATE ON public.monetization_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.monetization_config (base_rate_per_view) VALUES (0.001);

-- 2) creator_videos
CREATE TABLE public.creator_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  storage_path text NOT NULL,
  thumbnail_path text,
  duration_seconds integer,
  view_count bigint NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.creator_videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_videos TO authenticated;
GRANT ALL ON public.creator_videos TO service_role;
ALTER TABLE public.creator_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "published videos public" ON public.creator_videos FOR SELECT
  USING (is_published = true OR creator_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "creators insert own" ON public.creator_videos FOR INSERT
  WITH CHECK (creator_id = auth.uid());
CREATE POLICY "creators update own" ON public.creator_videos FOR UPDATE
  USING (creator_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "creators delete own" ON public.creator_videos FOR DELETE
  USING (creator_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER creator_videos_updated BEFORE UPDATE ON public.creator_videos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX creator_videos_creator_idx ON public.creator_videos(creator_id);
CREATE INDEX creator_videos_published_idx ON public.creator_videos(is_published, created_at DESC);

-- 3) video_views
CREATE TABLE public.video_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.creator_videos(id) ON DELETE CASCADE,
  viewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  country text,
  earnings_credited numeric(12,6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.video_views TO anon, authenticated;
GRANT SELECT ON public.video_views TO authenticated;
GRANT ALL ON public.video_views TO service_role;
ALTER TABLE public.video_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can log view" ON public.video_views FOR INSERT WITH CHECK (true);
CREATE POLICY "creator sees own video views" ON public.video_views FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.creator_videos v WHERE v.id = video_id
    AND (v.creator_id = auth.uid() OR public.has_role(auth.uid(),'admin')))
);
CREATE INDEX video_views_video_idx ON public.video_views(video_id);

-- 4) creator_earnings
CREATE TABLE public.creator_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  total_earned numeric(14,4) NOT NULL DEFAULT 0,
  total_paid_out numeric(14,4) NOT NULL DEFAULT 0,
  pending_balance numeric(14,4) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.creator_earnings TO authenticated;
GRANT ALL ON public.creator_earnings TO service_role;
ALTER TABLE public.creator_earnings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "creators view own earnings" ON public.creator_earnings FOR SELECT
  USING (creator_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER creator_earnings_updated BEFORE UPDATE ON public.creator_earnings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) trigger: credit earnings + bump view counter on each video_views insert
CREATE OR REPLACE FUNCTION public.credit_video_view()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _rate numeric(10,6);
  _creator uuid;
BEGIN
  SELECT base_rate_per_view INTO _rate FROM public.monetization_config ORDER BY created_at ASC LIMIT 1;
  IF _rate IS NULL THEN _rate := 0; END IF;
  SELECT creator_id INTO _creator FROM public.creator_videos WHERE id = NEW.video_id;
  NEW.earnings_credited := _rate;
  UPDATE public.creator_videos SET view_count = view_count + 1 WHERE id = NEW.video_id;
  INSERT INTO public.creator_earnings (creator_id, total_earned, pending_balance)
    VALUES (_creator, _rate, _rate)
    ON CONFLICT (creator_id) DO UPDATE
      SET total_earned = public.creator_earnings.total_earned + EXCLUDED.total_earned,
          pending_balance = public.creator_earnings.pending_balance + EXCLUDED.pending_balance,
          updated_at = now();
  RETURN NEW;
END; $$;
CREATE TRIGGER video_views_credit BEFORE INSERT ON public.video_views
  FOR EACH ROW EXECUTE FUNCTION public.credit_video_view();
