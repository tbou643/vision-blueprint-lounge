-- Analytics: replace the open insert rule with real checks on what may be written
DROP POLICY IF EXISTS "Anyone can insert analytics events" ON public.analytics_events;
CREATE POLICY "Visitors can insert valid analytics events"
ON public.analytics_events
FOR INSERT
TO anon, authenticated
WITH CHECK (
  event_type IN ('pageview', 'event', 'heartbeat', 'leave')
  AND length(session_id) BETWEEN 1 AND 100
  AND length(visitor_id) BETWEEN 1 AND 100
  AND length(path) BETWEEN 1 AND 2048
  AND created_at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes'
  AND coalesce(length(referrer), 0) <= 2048
  AND coalesce(length(referrer_domain), 0) <= 255
  AND coalesce(length(outbound_url), 0) <= 2048
  AND coalesce(length(user_agent), 0) <= 1024
  AND coalesce(length(utm_source), 0) <= 200
  AND coalesce(length(utm_medium), 0) <= 200
  AND coalesce(length(utm_campaign), 0) <= 200
  AND coalesce(length(event_name), 0) <= 100
  AND coalesce(length(event_label), 0) <= 200
  AND coalesce(length(event_position), 0) <= 100
  AND coalesce(length(section), 0) <= 100
  AND coalesce(length(form_step), 0) <= 100
  AND coalesce(length(device_type), 0) <= 50
  AND coalesce(length(browser), 0) <= 50
  AND coalesce(length(os), 0) <= 50
  AND coalesce(length(language), 0) <= 50
  AND coalesce(length(country), 0) <= 100
  AND coalesce(length(city), 0) <= 100
  AND coalesce(length(region), 0) <= 100
  AND coalesce(length(postal), 0) <= 20
  AND (meta IS NULL OR length(meta::text) <= 2000)
  AND (duration_ms IS NULL OR duration_ms BETWEEN 0 AND 604800000)
  AND (scroll_depth IS NULL OR scroll_depth BETWEEN 0 AND 100)
);

-- Waitlist: rows are written only by the join-waitlist function (service role), which validates input
DROP POLICY IF EXISTS "Public can insert waitlist" ON public.waitlist_signups;
REVOKE INSERT ON public.waitlist_signups FROM anon, authenticated;

-- Project images: files stay reachable by public URL; listing is admin-only
DROP POLICY IF EXISTS "Public can view project images" ON storage.objects;
CREATE POLICY "Admins can list project images"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'project-images' AND public.has_role(auth.uid(), 'admin'::public.app_role));

-- Email queue helpers: pin search_path (bodies already schema-qualify pgmq calls)
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = '';
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = '';
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = '';
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = '';