-- =============================================================================
-- Migration: 202612300001_complete_rls_and_indexes.sql
-- Purpose:
--   1. Add missing columns on evaluations (risk_assessment, best_practice_note, education_level, indicator_code, academic_year)
--   2. Complete missing Row-Level Security (RLS) policies across all 17 tables
--   3. Add performance indexes on foreign keys and frequently filtered columns
-- =============================================================================

-- 1. Enhance evaluations table for ONESQA 2567-2571 4-dimensional feedback & multi-level support
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS risk_assessment TEXT,
  ADD COLUMN IF NOT EXISTS best_practice_note TEXT,
  ADD COLUMN IF NOT EXISTS education_level VARCHAR(30) DEFAULT 'basic',
  ADD COLUMN IF NOT EXISTS indicator_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS academic_year VARCHAR(10);

-- 2. Helper function: check if current user is admin or school_leadership
CREATE OR REPLACE FUNCTION public.is_school_admin_or_leader(check_school_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND (check_school_id IS NULL OR school_id = check_school_id)
      AND role IN ('admin', 'school_leadership')
  );
$$;

-- 3. Complete RLS Policies (Idempotent via DROP POLICY IF EXISTS)

-- 3.1 SCHOOLS: Admins & leadership can insert/update school settings
DROP POLICY IF EXISTS schools_insert_admin ON public.schools;
CREATE POLICY schools_insert_admin ON public.schools FOR INSERT
WITH CHECK (auth.role() = 'authenticated' AND public.is_school_admin_or_leader(NULL));

DROP POLICY IF EXISTS schools_update_admin ON public.schools;
CREATE POLICY schools_update_admin ON public.schools FOR UPDATE
USING (public.is_school_admin_or_leader(id));

-- 3.2 ACADEMIC YEARS: Authenticated users can read; admins/leadership can insert/update
DROP POLICY IF EXISTS academic_years_read_all ON public.academic_years;
CREATE POLICY academic_years_read_all ON public.academic_years FOR SELECT
USING (true);

DROP POLICY IF EXISTS academic_years_write_admin ON public.academic_years;
CREATE POLICY academic_years_write_admin ON public.academic_years FOR ALL
USING (public.is_school_admin_or_leader(school_id))
WITH CHECK (public.is_school_admin_or_leader(school_id));

-- 3.3 EVALUATION CYCLES: School members & assigned reviewers can read; members can create/update
DROP POLICY IF EXISTS evaluation_cycles_read_policy ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_read_policy ON public.evaluation_cycles FOR SELECT
USING (
  public.is_school_member(school_id)
  OR public.can_review_cycle(id)
);

DROP POLICY IF EXISTS evaluation_cycles_write_members ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_write_members ON public.evaluation_cycles FOR INSERT
WITH CHECK (public.is_school_member(school_id));

DROP POLICY IF EXISTS evaluation_cycles_update_members ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_update_members ON public.evaluation_cycles FOR UPDATE
USING (public.is_school_member(school_id));

-- 3.4 EVALUATIONS: School members can insert & update evaluations in their school's cycle
DROP POLICY IF EXISTS evaluations_insert_members ON public.evaluations;
CREATE POLICY evaluations_insert_members ON public.evaluations FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.evaluation_cycles ec
    WHERE ec.id = evaluations.evaluation_cycle_id
      AND public.is_school_member(ec.school_id)
  )
);

DROP POLICY IF EXISTS evaluations_update_members ON public.evaluations;
CREATE POLICY evaluations_update_members ON public.evaluations FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.evaluation_cycles ec
    WHERE ec.id = evaluations.evaluation_cycle_id
      AND (public.is_school_member(ec.school_id) OR public.can_review_cycle(ec.id))
  )
);

-- 3.5 EVIDENCE RECORDS: Allow uploader or school admin/leader to delete evidence
DROP POLICY IF EXISTS evidence_delete_uploader_or_admin ON public.evidence_records;
CREATE POLICY evidence_delete_uploader_or_admin ON public.evidence_records FOR DELETE
USING (
  uploader_id = auth.uid()
  OR public.is_school_admin_or_leader(school_id)
);

-- 3.6 EVIDENCE LINKS: Read for school members/reviewers, write/delete for school members
DROP POLICY IF EXISTS evidence_links_read_policy ON public.evidence_links;
CREATE POLICY evidence_links_read_policy ON public.evidence_links FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.evidence_records er
    WHERE er.id = evidence_links.evidence_id
      AND (
        public.is_school_member(er.school_id)
        OR (evidence_links.evaluation_cycle_id IS NOT NULL AND public.can_review_cycle(evidence_links.evaluation_cycle_id))
      )
  )
);

DROP POLICY IF EXISTS evidence_links_insert_members ON public.evidence_links;
CREATE POLICY evidence_links_insert_members ON public.evidence_links FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.evidence_records er
    WHERE er.id = evidence_links.evidence_id
      AND public.is_school_member(er.school_id)
  )
);

DROP POLICY IF EXISTS evidence_links_delete_members ON public.evidence_links;
CREATE POLICY evidence_links_delete_members ON public.evidence_links FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.evidence_records er
    WHERE er.id = evidence_links.evidence_id
      AND (er.uploader_id = auth.uid() OR public.is_school_admin_or_leader(er.school_id))
  )
);

-- 3.7 PROFILES & USER ROLES: Allow admins/leadership to update personnel profiles and roles
DROP POLICY IF EXISTS profiles_insert_own_or_admin ON public.profiles;
CREATE POLICY profiles_insert_own_or_admin ON public.profiles FOR INSERT
WITH CHECK (id = auth.uid() OR public.is_school_admin_or_leader(school_id));

DROP POLICY IF EXISTS profiles_update_admin ON public.profiles;
CREATE POLICY profiles_update_admin ON public.profiles FOR UPDATE
USING (id = auth.uid() OR public.is_school_admin_or_leader(school_id));

DROP POLICY IF EXISTS user_roles_write_admin ON public.user_roles;
CREATE POLICY user_roles_write_admin ON public.user_roles FOR ALL
USING (public.is_school_admin_or_leader(school_id))
WITH CHECK (public.is_school_admin_or_leader(school_id));

-- 3.8 REVIEWER ACCESS, REVIEW COMMENTS, AUDIT LOGS
DROP POLICY IF EXISTS reviewer_access_read_policy ON public.reviewer_access;
CREATE POLICY reviewer_access_read_policy ON public.reviewer_access FOR SELECT
USING (user_id = auth.uid() OR public.is_school_admin_or_leader(NULL));

DROP POLICY IF EXISTS reviewer_access_write_admin ON public.reviewer_access;
CREATE POLICY reviewer_access_write_admin ON public.reviewer_access FOR ALL
USING (public.is_school_admin_or_leader(NULL))
WITH CHECK (public.is_school_admin_or_leader(NULL));

DROP POLICY IF EXISTS review_comments_read_policy ON public.review_comments;
CREATE POLICY review_comments_read_policy ON public.review_comments FOR SELECT
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS review_comments_write_policy ON public.review_comments;
CREATE POLICY review_comments_write_policy ON public.review_comments FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS audit_logs_read_admin ON public.audit_logs;
CREATE POLICY audit_logs_read_admin ON public.audit_logs FOR SELECT
USING (public.is_school_admin_or_leader(school_id));

DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs;
CREATE POLICY audit_logs_insert_authenticated ON public.audit_logs FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- 4. Performance Indexes for Fast Queries & RLS Subqueries
CREATE INDEX IF NOT EXISTS idx_user_roles_user_school ON public.user_roles(user_id, school_id);
CREATE INDEX IF NOT EXISTS idx_profiles_school_id ON public.profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_academic_years_school_year ON public.academic_years(school_id, year DESC);
CREATE INDEX IF NOT EXISTS idx_indicators_standard_code ON public.indicators(standard_id, code);
CREATE INDEX IF NOT EXISTS idx_evaluation_cycles_school_year ON public.evaluation_cycles(school_id, academic_year_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_cycle_indicator ON public.evaluations(evaluation_cycle_id, indicator_id);
CREATE INDEX IF NOT EXISTS idx_evidence_records_school_year ON public.evidence_records(school_id, academic_year, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_evidence_links_evidence_indicator ON public.evidence_links(evidence_id, indicator_id);
CREATE INDEX IF NOT EXISTS idx_tasks_school_status_due ON public.tasks(school_id, status, due_at);
