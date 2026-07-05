
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;

  IF lower(NEW.email) IN ('kambaleushi@gmail.com', 'softwaredevelopper01@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role
FROM auth.users
WHERE lower(email) IN ('kambaleushi@gmail.com', 'softwaredevelopper01@gmail.com')
ON CONFLICT (user_id, role) DO NOTHING;

ALTER TABLE public.video_views
  ADD COLUMN IF NOT EXISTS view_day date
  GENERATED ALWAYS AS (((created_at AT TIME ZONE 'UTC'))::date) STORED;

-- dedupe existing rows before adding the unique index
DELETE FROM public.video_views v
USING (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY video_id, viewer_id, ((created_at AT TIME ZONE 'UTC')::date)
    ORDER BY created_at
  ) AS rn
  FROM public.video_views
  WHERE viewer_id IS NOT NULL
) dup
WHERE v.id = dup.id AND dup.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS video_views_unique_viewer_daily
  ON public.video_views (video_id, viewer_id, view_day)
  WHERE viewer_id IS NOT NULL;
