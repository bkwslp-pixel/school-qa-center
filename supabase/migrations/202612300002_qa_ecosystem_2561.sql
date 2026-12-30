-- =============================================================================
-- Migration: 202612300002_qa_ecosystem_2561.sql
-- Purpose:
--   Support the complete IQA-EQA Quality Assurance Ecosystem compliant with:
--   1. กฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. 2561 (7-step PDCA cycle, school targets,
--      board approval, and parent agency SAR submission)
--   2. National & Local Education Policies (DOE, Happy Learning, RT/NT/O-NET/DSPM)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.qa_ecosystem_states (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year VARCHAR(10) NOT NULL,
  steps_json JSONB DEFAULT '{}'::jsonb,
  targets_json JSONB DEFAULT '[]'::jsonb,
  projects_json JSONB DEFAULT '[]'::jsonb,
  policy_metrics_json JSONB DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(school_id, academic_year)
);

ALTER TABLE public.qa_ecosystem_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS qa_ecosystem_states_read_all ON public.qa_ecosystem_states;
CREATE POLICY qa_ecosystem_states_read_all ON public.qa_ecosystem_states FOR SELECT
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS qa_ecosystem_states_write_members ON public.qa_ecosystem_states;
CREATE POLICY qa_ecosystem_states_write_members ON public.qa_ecosystem_states FOR ALL
USING (public.is_school_member(school_id))
WITH CHECK (public.is_school_member(school_id));

CREATE INDEX IF NOT EXISTS idx_qa_ecosystem_school_year
  ON public.qa_ecosystem_states(school_id, academic_year);
