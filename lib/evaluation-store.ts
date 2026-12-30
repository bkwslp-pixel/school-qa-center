// lib/evaluation-store.ts
// Unified persistence helper for SAR Self-Assessment scores & qualitative notes
// Syncs seamlessly across Dashboard, EvaluationsModule, and ReportsModule

export type FrameworkLevelKey = "early" | "basic";

export interface SavedIndicatorEvaluation {
  code: string;
  selfScore: number;
  evaluatedScore?: number | null;
  strengths: string;
  weaknesses: string;
  improvementPlan: string;
  riskAssessment: string;
  bestPracticeNote: string;
  status: "draft" | "submitted" | "verified" | "approved";
  updatedAt?: string;
}

const STORAGE_PREFIX = "qa_eval_committed";

export function getEvaluationStoreKey(academicYear: string, level: FrameworkLevelKey): string {
  return `${STORAGE_PREFIX}_${academicYear}_${level}`;
}

export function loadLocalEvaluations(
  academicYear: string,
  level: FrameworkLevelKey
): Record<string, SavedIndicatorEvaluation> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(getEvaluationStoreKey(academicYear, level));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, SavedIndicatorEvaluation>;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveLocalEvaluations(
  academicYear: string,
  level: FrameworkLevelKey,
  items: SavedIndicatorEvaluation[]
): void {
  if (typeof window === "undefined") return;
  try {
    const existing = loadLocalEvaluations(academicYear, level);
    const next = { ...existing };
    for (const item of items) {
      next[item.code] = {
        ...item,
        updatedAt: new Date().toISOString(),
      };
    }
    localStorage.setItem(getEvaluationStoreKey(academicYear, level), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function scoreToQualityLabel(score?: number | null): string {
  if (!score || score <= 0) return "รอการประเมิน";
  if (score >= 5) return "ยอดเยี่ยม (ระดับ 5)";
  if (score === 4) return "ดีเลิศ (ระดับ 4)";
  if (score === 3) return "ได้มาตรฐาน (ระดับ 3)";
  if (score === 2) return "กำลังพัฒนา (ระดับ 2)";
  return "เริ่มต้น (ระดับ 1)";
}

/**
 * Pack extra ONESQA 4-dimension fields (Risk-R & Best Practice) into improvement_plan
 * as a structured footer only when fallback DB schema lacks dedicated columns,
 * and unpack them cleanly when reading back.
 */
const RISK_TAG = "\n\n[Risk-R]: ";
const BP_TAG = "\n[Best-Practice]: ";

export function packImprovementFields(
  improvementPlan: string,
  riskAssessment: string,
  bestPracticeNote: string
): string | null {
  const base = improvementPlan.trim();
  const risk = riskAssessment.trim();
  const bp = bestPracticeNote.trim();
  if (!base && !risk && !bp) return null;
  let combined = base;
  if (risk) combined += `${RISK_TAG}${risk}`;
  if (bp) combined += `${BP_TAG}${bp}`;
  return combined;
}

export function unpackImprovementFields(
  rawImprovementPlan?: string | null,
  rawRisk?: string | null,
  rawBp?: string | null
): { improvementPlan: string; riskAssessment: string; bestPracticeNote: string } {
  let text = rawImprovementPlan ?? "";
  let bestPracticeNote = rawBp ?? "";
  let riskAssessment = rawRisk ?? "";

  const bpIdx = text.indexOf(BP_TAG);
  if (bpIdx !== -1) {
    if (!bestPracticeNote) {
      bestPracticeNote = text.slice(bpIdx + BP_TAG.length).trim();
    }
    text = text.slice(0, bpIdx);
  }

  const riskIdx = text.indexOf(RISK_TAG);
  if (riskIdx !== -1) {
    if (!riskAssessment) {
      riskAssessment = text.slice(riskIdx + RISK_TAG.length).trim();
    }
    text = text.slice(0, riskIdx);
  }

  return {
    improvementPlan: text.trim(),
    riskAssessment,
    bestPracticeNote,
  };
}
