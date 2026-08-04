CREATE TABLE public.forum_boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.forum_boards TO authenticated;
GRANT ALL ON public.forum_boards TO service_role;
ALTER TABLE public.forum_boards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "boards readable by members" ON public.forum_boards FOR SELECT TO authenticated USING (is_active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage boards" ON public.forum_boards FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
GRANT INSERT, UPDATE, DELETE ON public.forum_boards TO authenticated;
CREATE TRIGGER forum_boards_updated BEFORE UPDATE ON public.forum_boards FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.forum_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.forum_boards(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  reply_count INTEGER NOT NULL DEFAULT 0,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.forum_threads TO authenticated;
GRANT ALL ON public.forum_threads TO service_role;
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "threads readable by members" ON public.forum_threads FOR SELECT TO authenticated USING (true);
CREATE POLICY "members create threads" ON public.forum_threads FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
CREATE POLICY "authors or admins update threads" ON public.forum_threads FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "authors or admins delete threads" ON public.forum_threads FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER forum_threads_updated BEFORE UPDATE ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX forum_threads_board_idx ON public.forum_threads (board_id, is_pinned DESC, last_activity_at DESC);

CREATE TABLE public.forum_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.forum_replies TO authenticated;
GRANT ALL ON public.forum_replies TO service_role;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "replies readable by members" ON public.forum_replies FOR SELECT TO authenticated USING (true);
CREATE POLICY "members create replies" ON public.forum_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id AND NOT EXISTS (SELECT 1 FROM public.forum_threads t WHERE t.id = thread_id AND t.is_locked));
CREATE POLICY "authors or admins update replies" ON public.forum_replies FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "authors or admins delete replies" ON public.forum_replies FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER forum_replies_updated BEFORE UPDATE ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX forum_replies_thread_idx ON public.forum_replies (thread_id, created_at);

CREATE OR REPLACE FUNCTION public.forum_bump_thread()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _owner UUID; _tid UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.forum_threads SET reply_count = reply_count + 1, last_activity_at = now() WHERE id = NEW.thread_id
      RETURNING author_id INTO _owner;
    IF _owner IS NOT NULL AND _owner <> NEW.author_id THEN
      INSERT INTO public.notifications(recipient_id, actor_id, type, target_type, target_id, body)
      VALUES (_owner, NEW.author_id, 'comment', 'thread', NEW.thread_id, left(NEW.body, 140));
    END IF;
    RETURN NEW;
  ELSE
    UPDATE public.forum_threads SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = OLD.thread_id;
    RETURN OLD;
  END IF;
END; $$;
CREATE TRIGGER forum_replies_bump AFTER INSERT ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION public.forum_bump_thread();
CREATE TRIGGER forum_replies_unbump AFTER DELETE ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION public.forum_bump_thread();

INSERT INTO public.forum_boards (slug, title, description, sort_order) VALUES
 ('announcements','Announcements','Official family news and platform updates',1),
 ('general','General Discussion','Everyday conversation with the whole family',2),
 ('memories','Memories & Stories','Share old photos, letters and family stories',3),
 ('events','Event Planning','Coordinate reunions, trips and celebrations',4),
 ('genealogy','Genealogy Help','Research questions, records and family tree tips',5);