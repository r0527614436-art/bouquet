-- 1. Content tables: public read stays, writes admin-only
DROP POLICY IF EXISTS "Anyone can manage categories" ON public.categories;
DROP POLICY IF EXISTS "Anyone can manage homepage slides" ON public.homepage_slides;
DROP POLICY IF EXISTS "Anyone can manage popups" ON public.popups;
DROP POLICY IF EXISTS "Anyone can manage testimonials" ON public.testimonials;

CREATE POLICY "Admins can insert categories" ON public.categories FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can update categories" ON public.categories FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can delete categories" ON public.categories FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can insert homepage slides" ON public.homepage_slides FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can update homepage slides" ON public.homepage_slides FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can delete homepage slides" ON public.homepage_slides FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can insert popups" ON public.popups FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can update popups" ON public.popups FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can delete popups" ON public.popups FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can view all testimonials" ON public.testimonials FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can insert testimonials" ON public.testimonials FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can update testimonials" ON public.testimonials FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can delete testimonials" ON public.testimonials FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- 2. Storage: public URLs keep working (public buckets); writes and listing admin-only
DROP POLICY IF EXISTS "Admin can delete catalog images" ON storage.objects;
DROP POLICY IF EXISTS "Admin can delete homepage slide images" ON storage.objects;
DROP POLICY IF EXISTS "Admin can update catalog images" ON storage.objects;
DROP POLICY IF EXISTS "Admin can update homepage slide images" ON storage.objects;
DROP POLICY IF EXISTS "Admin can upload catalog images" ON storage.objects;
DROP POLICY IF EXISTS "Admin can upload homepage slide images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update catalog PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload catalog PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view catalog images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view homepage slide images" ON storage.objects;

CREATE POLICY "Admins can list site files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('catalog-images', 'homepage-slides', 'catalog-pdfs')
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can upload site files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('catalog-images', 'homepage-slides', 'catalog-pdfs')
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can update site files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('catalog-images', 'homepage-slides', 'catalog-pdfs')
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK (bucket_id IN ('catalog-images', 'homepage-slides', 'catalog-pdfs')
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins can delete site files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('catalog-images', 'homepage-slides', 'catalog-pdfs')
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- 3. Retire the legacy shared panel password value
UPDATE public.admin_settings
SET password = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    updated_at = now()
WHERE id = 1;

-- 4. Scheduler-only secret for the maintenance email
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'maintenance_cron_secret') THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'maintenance_cron_secret',
      'Shared secret sent by the send-maintenance-order cron job'
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.verify_maintenance_cron_secret(_secret text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(length(_secret) > 0 AND EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'maintenance_cron_secret' AND decrypted_secret = _secret
  ), false)
$$;

REVOKE ALL ON FUNCTION public.verify_maintenance_cron_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_maintenance_cron_secret(text) TO service_role;

SELECT cron.alter_job(
  job_id := (SELECT jobid FROM cron.job WHERE jobname = 'send-maintenance-order'),
  command := $cmd$
    SELECT
      net.http_post(
          url:='https://iwxzivzomvjocjbcsafb.supabase.co/functions/v1/send-maintenance-order',
          headers:=jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3eHppdnpvbXZqb2NqYmNzYWZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTEyODU1MTcsImV4cCI6MjA2Njg2MTUxN30.NvYjt2H4lKAK6OjPBGJO-VGjwAslEW1-6nyEC0jeOY8',
            'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'maintenance_cron_secret')
          ),
          body:='{"scheduled": true}'::jsonb
      ) as request_id;
  $cmd$
);