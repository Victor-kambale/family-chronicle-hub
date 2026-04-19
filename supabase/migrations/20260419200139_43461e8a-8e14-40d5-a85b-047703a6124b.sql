-- Speed up server-side filtered queries on the admin pages
CREATE INDEX IF NOT EXISTS idx_transactions_status_created_at
  ON public.transactions (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at
  ON public.transactions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_action_created_at
  ON public.activity_logs (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
  ON public.activity_logs (created_at DESC);