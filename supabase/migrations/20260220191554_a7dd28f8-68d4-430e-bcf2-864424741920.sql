
-- Activity logs table for real-time admin monitoring
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action text NOT NULL,
  target_type text,
  target_id text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all activity logs"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated users can insert activity logs"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can insert any activity logs"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

-- Enable realtime for activity logs
ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_logs;

-- Payment methods table for admin-managed QR codes & gateways
CREATE TABLE public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL, -- 'qr_code', 'gateway', 'mobile_money'
  provider text NOT NULL, -- 'wechat', 'alipay', 'unionpay', 'cashapp', 'stripe', 'paypal', 'mobile_money'
  qr_image_url text,
  config jsonb DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  is_hidden boolean NOT NULL DEFAULT false,
  display_order integer DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active payment methods"
  ON public.payment_methods FOR SELECT
  USING (is_active = true AND is_hidden = false);

CREATE POLICY "Admins can view all payment methods"
  ON public.payment_methods FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can insert payment methods"
  ON public.payment_methods FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can update payment methods"
  ON public.payment_methods FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can delete payment methods"
  ON public.payment_methods FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_payment_methods_updated_at
  BEFORE UPDATE ON public.payment_methods
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Storage bucket for QR code images
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-qrcodes', 'payment-qrcodes', true);

CREATE POLICY "Anyone can view QR codes"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-qrcodes');

CREATE POLICY "Admins can upload QR codes"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'payment-qrcodes' AND public.is_admin(auth.uid()));

CREATE POLICY "Admins can update QR codes"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'payment-qrcodes' AND public.is_admin(auth.uid()));

CREATE POLICY "Admins can delete QR codes"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'payment-qrcodes' AND public.is_admin(auth.uid()));
