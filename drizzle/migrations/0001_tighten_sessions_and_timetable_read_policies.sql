-- Replace tautological (always-true) SELECT policies with real role-scoped predicates.

-- academic_sessions: sessions are institutional reference data read only by
-- signed-in college staff (registrar/academic screens). No anonymous access.
DROP POLICY IF EXISTS "Anyone reads sessions" ON public.academic_sessions;
CREATE POLICY "Signed-in staff read sessions"
  ON public.academic_sessions
  FOR SELECT
  TO authenticated
  USING (private.is_staff_member(auth.uid()));

-- timetable_entries: staff see only timetable information in their own scope.
-- Academic administrators (super_admin/admin/provost/deputy_provost/registrar)
-- see everything; a named lecturer sees entries they teach or are assigned to;
-- a Head of Department sees entries in their department; the creator sees own rows.
DROP POLICY IF EXISTS "Signed in users read timetable" ON public.timetable_entries;
CREATE POLICY "Staff see timetable entries in their scope"
  ON public.timetable_entries
  FOR SELECT
  TO authenticated
  USING (
    private.is_academic_admin(auth.uid())
    OR lecturer_user_id = auth.uid()
    OR (course_id IS NOT NULL AND private.teaches_course(auth.uid(), course_id))
    OR (department_id IS NOT NULL AND department_id = ANY (private.hod_departments(auth.uid())))
    OR created_by = auth.uid()
  );
