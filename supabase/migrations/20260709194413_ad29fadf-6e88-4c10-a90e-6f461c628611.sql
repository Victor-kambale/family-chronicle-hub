-- Tighten events read policy: authenticated only (was public true)
DROP POLICY IF EXISTS "Anyone can view events" ON public.events;
CREATE POLICY "Authenticated users can view events"
ON public.events FOR SELECT
TO authenticated
USING (true);
REVOKE SELECT ON public.events FROM anon;