ALTER POLICY announcements_select ON public.announcements
USING (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'trainer'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'student'::public.app_role))
);