ALTER TABLE public.subscriptions ADD COLUMN stripe_sync_started_at timestamptz;
--> statement-breakpoint
CREATE FUNCTION public.grant_paid_day_pass(_user_id uuid, _stripe_session_id text, _environment text)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  granted_at timestamptz;
  latest_expiry timestamptz;
BEGIN
  -- Serialize different sessions for the same user while calculating extensions.
  PERFORM pg_advisory_xact_lock(hashtextextended('docfixy:day-pass:' || _environment || ':' || _user_id::text, 0));
  IF EXISTS (SELECT 1 FROM public.day_passes WHERE stripe_session_id = _stripe_session_id) THEN
    RETURN;
  END IF;

  granted_at := clock_timestamp();
  SELECT max(expires_at) INTO latest_expiry
  FROM public.day_passes WHERE user_id = _user_id AND environment = _environment;

  INSERT INTO public.day_passes (user_id, stripe_session_id, starts_at, expires_at, environment)
  VALUES (_user_id, _stripe_session_id, granted_at, greatest(granted_at, latest_expiry) + interval '24 hours', _environment)
  ON CONFLICT (stripe_session_id) DO NOTHING;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.grant_paid_day_pass(uuid, text, text) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.grant_paid_day_pass(uuid, text, text) TO service_role;
--> statement-breakpoint
CREATE FUNCTION public.sync_paid_subscription(
  _user_id uuid, _stripe_subscription_id text, _stripe_customer_id text,
  _product_id text, _price_id text, _status text, _current_period_start timestamptz,
  _current_period_end timestamptz, _cancel_at_period_end boolean, _environment text,
  _sync_started_at timestamptz
)
RETURNS void LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.subscriptions AS current_subscription (
    user_id, stripe_subscription_id, stripe_customer_id, product_id, price_id, status,
    current_period_start, current_period_end, cancel_at_period_end, environment, stripe_sync_started_at
  ) VALUES (
    _user_id, _stripe_subscription_id, _stripe_customer_id, _product_id, _price_id, _status,
    _current_period_start, _current_period_end, _cancel_at_period_end, _environment, _sync_started_at
  ) ON CONFLICT (stripe_subscription_id) DO UPDATE SET
    stripe_customer_id = excluded.stripe_customer_id,
    product_id = excluded.product_id,
    price_id = excluded.price_id,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    updated_at = now(),
    stripe_sync_started_at = excluded.stripe_sync_started_at
  WHERE current_subscription.user_id = excluded.user_id
    AND current_subscription.environment = excluded.environment
    AND (current_subscription.stripe_sync_started_at IS NULL
      OR current_subscription.stripe_sync_started_at < excluded.stripe_sync_started_at);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.sync_paid_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, boolean, text, timestamptz) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.sync_paid_subscription(uuid, text, text, text, text, text, timestamptz, timestamptz, boolean, text, timestamptz) TO service_role;
