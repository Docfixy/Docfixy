CREATE OR REPLACE FUNCTION public.compression_usage(
  _primary_subject text,
  _network_subject text,
  _daily_limit integer,
  _network_limit integer,
  _consume boolean
)
RETURNS TABLE (used integer, decision text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  usage_day date := (now() AT TIME ZONE 'UTC')::date;
  primary_count integer;
  network_count integer;
BEGIN
  IF _consume THEN
    INSERT INTO public.usage_counts (subject, day, count)
    SELECT subject, usage_day, 0
    FROM (SELECT DISTINCT unnest(ARRAY[_primary_subject, _network_subject]) AS subject) AS subjects
    WHERE subject IS NOT NULL
    ORDER BY subject
    ON CONFLICT (subject, day) DO NOTHING;

    -- A consistent lock order serializes overlapping accounts and networks.
    PERFORM counts.subject FROM public.usage_counts AS counts
    WHERE counts.day = usage_day AND counts.subject IN (_primary_subject, _network_subject)
    ORDER BY counts.subject
    FOR UPDATE;
  END IF;

  SELECT coalesce(max(count) FILTER (WHERE subject = _primary_subject), 0),
         coalesce(max(count) FILTER (WHERE subject = _network_subject), 0)
  INTO primary_count, network_count
  FROM public.usage_counts
  WHERE day = usage_day AND subject IN (_primary_subject, _network_subject);

  IF primary_count >= _daily_limit THEN
    RETURN QUERY SELECT primary_count, 'daily-limit'::text;
  ELSIF network_count >= _network_limit THEN
    RETURN QUERY SELECT primary_count, 'network-limit'::text;
  ELSIF _consume THEN
    UPDATE public.usage_counts SET count = count + 1
    WHERE day = usage_day AND subject IN (_primary_subject, _network_subject);
    RETURN QUERY SELECT primary_count + 1, 'allowed'::text;
  ELSE
    RETURN QUERY SELECT primary_count, 'allowed'::text;
  END IF;
END $$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.compression_usage(text, text, integer, integer, boolean)
  FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.compression_usage(text, text, integer, integer, boolean)
  TO service_role;
