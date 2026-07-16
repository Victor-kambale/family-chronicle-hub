
CREATE TABLE public.client_errors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id TEXT,
  scope TEXT,
  message TEXT NOT NULL,
  stack TEXT,
  path TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.client_errors TO authenticated;
GRANT INSERT ON public.client_errors TO anon, authenticated;
GRANT ALL ON public.client_errors TO service_role;

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone can log a client error" ON public.client_errors
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "admins read errors" ON public.client_errors
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_client_errors_created ON public.client_errors (created_at DESC);
CREATE INDEX idx_client_errors_user ON public.client_errors (user_id);

-- Simple rate-limit table usable by edge functions (via service role)
CREATE TABLE public.rate_limits (
  bucket TEXT NOT NULL,
  key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, key, window_start)
);
GRANT ALL ON public.rate_limits TO service_role;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  _bucket TEXT, _key TEXT, _max INTEGER, _window_seconds INTEGER
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _win TIMESTAMPTZ := date_trunc('second', now()) - (extract(epoch from now())::int % _window_seconds) * interval '1 second';
  _cnt INTEGER;
BEGIN
  INSERT INTO public.rate_limits(bucket, key, window_start, count)
    VALUES (_bucket, _key, _win, 1)
  ON CONFLICT (bucket, key, window_start)
    DO UPDATE SET count = public.rate_limits.count + 1
  RETURNING count INTO _cnt;
  RETURN _cnt <= _max;
END; $$;
