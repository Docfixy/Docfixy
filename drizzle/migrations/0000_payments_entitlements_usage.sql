CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  stripe_subscription_id text NOT NULL UNIQUE,
  stripe_customer_id text NOT NULL,
  product_id text NOT NULL,
  price_id text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean DEFAULT false,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX idx_subscriptions_user_id ON public.subscriptions(user_id);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own subscription" ON public.subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.day_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  stripe_session_id text NOT NULL UNIQUE,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  environment text NOT NULL DEFAULT 'sandbox',
  created_at timestamptz DEFAULT now()
);
CREATE INDEX idx_day_passes_user ON public.day_passes(user_id);
GRANT SELECT ON public.day_passes TO authenticated;
GRANT ALL ON public.day_passes TO service_role;
ALTER TABLE public.day_passes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own passes" ON public.day_passes FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.usage_counts (
  subject text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (subject, day)
);
GRANT ALL ON public.usage_counts TO service_role;
ALTER TABLE public.usage_counts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_premium(user_uuid uuid, check_env text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = user_uuid AND environment = check_env
    AND ((status IN ('active','trialing','past_due') AND (current_period_end IS NULL OR current_period_end > now()))
      OR (status = 'canceled' AND current_period_end > now())))
  OR EXISTS (SELECT 1 FROM public.day_passes WHERE user_id = user_uuid AND environment = check_env AND expires_at > now());
$$;

CREATE OR REPLACE FUNCTION public.bump_usage(_subjects text[], _limit int)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur int;
BEGIN
  SELECT coalesce(max(count),0) INTO cur FROM public.usage_counts WHERE subject = ANY(_subjects) AND day = current_date;
  IF cur >= _limit THEN RETURN -1; END IF;
  INSERT INTO public.usage_counts(subject, day, count) SELECT s, current_date, 1 FROM unnest(_subjects) s
    ON CONFLICT (subject, day) DO UPDATE SET count = public.usage_counts.count + 1;
  RETURN cur + 1;
END $$;
REVOKE EXECUTE ON FUNCTION public.bump_usage(text[], int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bump_usage(text[], int) TO service_role;