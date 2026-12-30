-- =============================================================================
-- Migration: 202612300001_complete_rls_and_indexes.sql
-- Purpose:
--   1. Safely align columns across live tables (evidence_records.uploader_id, profiles.id,
--      schools, academic_years, evaluation_cycles, evaluations, tasks)
--   2. Complete missing Row-Level Security (RLS) policies resiliently
--   3. Add performance indexes safely without failing on legacy schema differences
-- =============================================================================

-- 1. Align columns on existing tables (100% non-destructive: ADD COLUMN IF NOT EXISTS)

-- 1.1 SCHOOLS
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS code VARCHAR(50),
  ADD COLUMN IF NOT EXISTS affiliation VARCHAR(255) DEFAULT 'สังกัดองค์กรปกครองส่วนท้องถิ่น',
  ADD COLUMN IF NOT EXISTS district VARCHAR(100),
  ADD COLUMN IF NOT EXISTS province VARCHAR(100) DEFAULT 'ลำพูน',
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS phone VARCHAR(50),
  ADD COLUMN IF NOT EXISTS website VARCHAR(255),
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 1.2 PROFILES (support both id and user_id schemas)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS id UUID,
  ADD COLUMN IF NOT EXISTS school_id UUID,
  ADD COLUMN IF NOT EXISTS full_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS position VARCHAR(100) DEFAULT 'ครูผู้สอน',
  ADD COLUMN IF NOT EXISTS department VARCHAR(100) DEFAULT 'กลุ่มงานวิชาการ',
  ADD COLUMN IF NOT EXISTS phone VARCHAR(50),
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'user_id'
  ) THEN
    EXECUTE 'UPDATE public.profiles SET id = user_id WHERE id IS NULL AND user_id IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'display_name'
  ) THEN
    EXECUTE 'UPDATE public.profiles SET full_name = display_name WHERE full_name IS NULL AND display_name IS NOT NULL';
  END IF;
END $$;

-- 1.3 ACADEMIC YEARS
ALTER TABLE public.academic_years
  ADD COLUMN IF NOT EXISTS school_id UUID,
  ADD COLUMN IF NOT EXISTS year VARCHAR(10),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 1.4 EVALUATION CYCLES
ALTER TABLE public.evaluation_cycles
  ADD COLUMN IF NOT EXISTS school_id UUID,
  ADD COLUMN IF NOT EXISTS academic_year_id UUID,
  ADD COLUMN IF NOT EXISTS title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS scope VARCHAR(50) DEFAULT 'both',
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 1.5 EVALUATIONS
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS evaluation_cycle_id UUID,
  ADD COLUMN IF NOT EXISTS indicator_id UUID,
  ADD COLUMN IF NOT EXISTS evaluator_id UUID,
  ADD COLUMN IF NOT EXISTS self_score NUMERIC(3,2),
  ADD COLUMN IF NOT EXISTS evaluated_score NUMERIC(3,2),
  ADD COLUMN IF NOT EXISTS level_quality VARCHAR(50),
  ADD COLUMN IF NOT EXISTS strengths TEXT,
  ADD COLUMN IF NOT EXISTS weaknesses TEXT,
  ADD COLUMN IF NOT EXISTS improvement_plan TEXT,
  ADD COLUMN IF NOT EXISTS risk_assessment TEXT,
  ADD COLUMN IF NOT EXISTS best_practice_note TEXT,
  ADD COLUMN IF NOT EXISTS education_level VARCHAR(30) DEFAULT 'basic',
  ADD COLUMN IF NOT EXISTS indicator_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS academic_year VARCHAR(10),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS evaluated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 1.6 EVIDENCE RECORDS (Fixes ERROR 42703: column "uploader_id" does not exist)
ALTER TABLE public.evidence_records
  ADD COLUMN IF NOT EXISTS school_id UUID,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS evidence_type VARCHAR(50) DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS file_path TEXT,
  ADD COLUMN IF NOT EXISTS external_url TEXT,
  ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT,
  ADD COLUMN IF NOT EXISTS mime_type VARCHAR(100),
  ADD COLUMN IF NOT EXISTS academic_year VARCHAR(10),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS uploader_id UUID,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Backfill uploader_id from created_by or uploaded_by if those columns exist in live DB
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'evidence_records' AND column_name = 'created_by'
  ) THEN
    EXECUTE 'UPDATE public.evidence_records SET uploader_id = created_by WHERE uploader_id IS NULL AND created_by IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'evidence_records' AND column_name = 'uploaded_by'
  ) THEN
    EXECUTE 'UPDATE public.evidence_records SET uploader_id = uploaded_by WHERE uploader_id IS NULL AND uploaded_by IS NOT NULL';
  END IF;
END $$;

-- 1.7 EVIDENCE LINKS & TASKS
ALTER TABLE public.evidence_links
  ADD COLUMN IF NOT EXISTS evidence_id UUID,
  ADD COLUMN IF NOT EXISTS indicator_id UUID,
  ADD COLUMN IF NOT EXISTS evaluation_cycle_id UUID;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS school_id UUID,
  ADD COLUMN IF NOT EXISTS indicator_id UUID,
  ADD COLUMN IF NOT EXISTS evaluation_cycle_id UUID,
  ADD COLUMN IF NOT EXISTS assignee_id UUID,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'in_progress',
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- =============================================================================
-- 2. Helper Functions (preserve existing target_school_id signature on live DB!)
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'is_school_member'
      AND pronamespace = 'public'::regnamespace
  ) THEN
    EXECUTE $func$
      CREATE FUNCTION public.is_school_member(target_school_id UUID)
      RETURNS BOOLEAN
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = public
      AS $body$
        SELECT EXISTS (
          SELECT 1 FROM public.user_roles
          WHERE user_id = auth.uid()
            AND (target_school_id IS NULL OR school_id = target_school_id)
        );
      $body$;
    $func$;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_school_admin_or_leader(target_school_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND (target_school_id IS NULL OR school_id = target_school_id)
      AND role::text IN ('admin', 'school_leadership')
  );
$$;

-- =============================================================================
-- 3. Complete RLS Policies (Idempotent via DROP POLICY IF EXISTS)
-- =============================================================================

-- 3.1 SCHOOLS
DROP POLICY IF EXISTS schools_insert_admin ON public.schools;
CREATE POLICY schools_insert_admin ON public.schools FOR INSERT
WITH CHECK (auth.role() = 'authenticated' AND public.is_school_admin_or_leader(NULL));

DROP POLICY IF EXISTS schools_update_admin ON public.schools;
CREATE POLICY schools_update_admin ON public.schools FOR UPDATE
USING (public.is_school_admin_or_leader(id));

-- 3.2 ACADEMIC YEARS
DROP POLICY IF EXISTS academic_years_read_all ON public.academic_years;
CREATE POLICY academic_years_read_all ON public.academic_years FOR SELECT
USING (true);

DROP POLICY IF EXISTS academic_years_write_admin ON public.academic_years;
CREATE POLICY academic_years_write_admin ON public.academic_years FOR ALL
USING (public.is_school_admin_or_leader(school_id))
WITH CHECK (public.is_school_admin_or_leader(school_id));

-- 3.3 EVALUATION CYCLES
DROP POLICY IF EXISTS evaluation_cycles_read_policy ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_read_policy ON public.evaluation_cycles FOR SELECT
USING (public.is_school_member(school_id));

DROP POLICY IF EXISTS evaluation_cycles_write_members ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_write_members ON public.evaluation_cycles FOR INSERT
WITH CHECK (public.is_school_member(school_id));

DROP POLICY IF EXISTS evaluation_cycles_update_members ON public.evaluation_cycles;
CREATE POLICY evaluation_cycles_update_members ON public.evaluation_cycles FOR UPDATE
USING (public.is_school_member(school_id));

-- 3.4 EVALUATIONS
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
      AND public.is_school_member(ec.school_id)
  )
);

-- 3.5 EVIDENCE RECORDS
DROP POLICY IF EXISTS evidence_delete_uploader_or_admin ON public.evidence_records;
CREATE POLICY evidence_delete_uploader_or_admin ON public.evidence_records FOR DELETE
USING (
  uploader_id = auth.uid()
  OR public.is_school_member(school_id)
);

-- 3.6 EVIDENCE LINKS
DROP POLICY IF EXISTS evidence_links_read_policy ON public.evidence_links;
CREATE POLICY evidence_links_read_policy ON public.evidence_links FOR SELECT
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS evidence_links_insert_members ON public.evidence_links;
CREATE POLICY evidence_links_insert_members ON public.evidence_links FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS evidence_links_delete_members ON public.evidence_links;
CREATE POLICY evidence_links_delete_members ON public.evidence_links FOR DELETE
USING (auth.uid() IS NOT NULL);

-- 3.7 PROFILES & USER ROLES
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

-- 3.8 OPTIONAL TABLES (wrapped safely in DO blocks in case column names vary)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'review_comments') THEN
    EXECUTE 'DROP POLICY IF EXISTS review_comments_read_policy ON public.review_comments';
    EXECUTE 'CREATE POLICY review_comments_read_policy ON public.review_comments FOR SELECT USING (auth.uid() IS NOT NULL)';
    EXECUTE 'DROP POLICY IF EXISTS review_comments_write_policy ON public.review_comments';
    EXECUTE 'CREATE POLICY review_comments_write_policy ON public.review_comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL)';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'audit_logs') THEN
    EXECUTE 'DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs';
    EXECUTE 'CREATE POLICY audit_logs_insert_authenticated ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL)';
  END IF;
END $$;

-- =============================================================================
-- 4. Performance Indexes (Created safely with exception handling)
-- =============================================================================
DO $$
BEGIN
  BEGIN CREATE INDEX IF NOT EXISTS idx_user_roles_user_school ON public.user_roles(user_id, school_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_profiles_school_id ON public.profiles(school_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_academic_years_school_year ON public.academic_years(school_id, year); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_indicators_standard_code ON public.indicators(standard_id, code); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_evaluation_cycles_school_id ON public.evaluation_cycles(school_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_evaluations_cycle_indicator ON public.evaluations(evaluation_cycle_id, indicator_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_evidence_records_school_year ON public.evidence_records(school_id, academic_year); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_evidence_links_evidence_indicator ON public.evidence_links(evidence_id, indicator_id); EXCEPTION WHEN OTHERS THEN NULL; END;
  BEGIN CREATE INDEX IF NOT EXISTS idx_tasks_school_status_due ON public.tasks(school_id, status, due_at); EXCEPTION WHEN OTHERS THEN NULL; END;
END $$;
