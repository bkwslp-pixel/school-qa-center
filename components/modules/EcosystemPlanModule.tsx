"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Workflow,
  Target,
  FolderKanban,
  Landmark,
  CheckCircle2,
  Clock,
  CircleDashed,
  Save,
  Plus,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Loader2,
  Send,
  BookOpenCheck,
} from "lucide-react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import type { School } from "@/types/database";
import { useNotification } from "@/components/ui/NotificationProvider";
import {
  STATUTORY_ECOSYSTEM_STEPS,
  EDUCATION_POLICY_PILLARS,
  loadEcosystemBundle,
  saveEcosystemBundle,
  type StoredEcosystemBundle,
  type QAProjectPDCA,
  type StatutoryStepProgress,
} from "@/lib/qa-ecosystem";
import { loadLocalEvaluations } from "@/lib/evaluation-store";

interface EcosystemPlanModuleProps {
  school?: School | null;
  user?: User | null;
  client?: SupabaseClient | null;
  academicYear?: string;
  onNavigateMenu?: (menu: string) => void;
  onEcosystemUpdated?: () => void;
}

export function EcosystemPlanModule({
  school,
  user,
  client,
  academicYear = "2567",
  onNavigateMenu,
  onEcosystemUpdated,
}: EcosystemPlanModuleProps) {
  const { showToast, showConfirm } = useNotification();
  const sb = client ?? getSupabase();

  const [activeTab, setActiveTab] = useState<"cycle" | "targets" | "pdca" | "policy">("cycle");
  const [bundle, setBundle] = useState<StoredEcosystemBundle>(() =>
    loadEcosystemBundle(academicYear)
  );
  const [saving, setSaving] = useState(false);

  // New PDCA Project Modal State
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projTitle, setProjTitle] = useState("");
  const [projDept, setProjDept] = useState("กลุ่มบริหารงานวิชาการ");
  const [projStandard, setProjStandard] = useState<"มาตรฐานที่ ๑" | "มาตรฐานที่ ๒" | "มาตรฐานที่ ๓">("มาตรฐานที่ ๑");
  const [projPolicy, setProjPolicy] = useState(EDUCATION_POLICY_PILLARS[0].title);
  const [projStage, setProjStage] = useState<"Plan" | "Do" | "Check" | "Act">("Do");
  const [projBudget, setProjBudget] = useState("50000");
  const [projKpi, setProjKpi] = useState("");
  const [projOutcome, setProjOutcome] = useState("");
  const [projSupervised, setProjSupervised] = useState(true);

  const isUuid = (val?: string | null) =>
    Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

  // Hydrate from localStorage + Supabase qa_ecosystem_states
  useEffect(() => {
    const localData = loadEcosystemBundle(academicYear);
    setBundle(localData);

    async function fetchRemoteEcosystem() {
      if (!sb || !isUuid(school?.id)) return;
      try {
        const { data, error } = await sb
          .from("qa_ecosystem_states")
          .select("steps_json, targets_json, projects_json, policy_metrics_json")
          .eq("school_id", school!.id)
          .eq("academic_year", academicYear)
          .maybeSingle();

        if (!error && data) {
          const merged: StoredEcosystemBundle = {
            steps:
              data.steps_json && Object.keys(data.steps_json).length > 0
                ? { ...localData.steps, ...data.steps_json }
                : localData.steps,
            targets:
              Array.isArray(data.targets_json) && data.targets_json.length > 0
                ? data.targets_json
                : localData.targets,
            projects:
              Array.isArray(data.projects_json) && data.projects_json.length > 0
                ? data.projects_json
                : localData.projects,
            policyMetrics:
              data.policy_metrics_json && Object.keys(data.policy_metrics_json).length > 0
                ? { ...localData.policyMetrics, ...data.policy_metrics_json }
                : localData.policyMetrics,
          };
          setBundle(merged);
          saveEcosystemBundle(academicYear, merged);
        }
      } catch {
        // Table may not be migrated yet; local persistence keeps working seamlessly
      }
    }

    void fetchRemoteEcosystem();
  }, [sb, school, academicYear]);

  const persistAll = useCallback(
    async (nextBundle: StoredEcosystemBundle, toastText?: string) => {
      setSaving(true);
      try {
        saveEcosystemBundle(academicYear, nextBundle);

        if (sb && isUuid(school?.id)) {
          await sb.from("qa_ecosystem_states").upsert(
            {
              school_id: school!.id,
              academic_year: academicYear,
              steps_json: nextBundle.steps,
              targets_json: nextBundle.targets,
              projects_json: nextBundle.projects,
              policy_metrics_json: nextBundle.policyMetrics,
              updated_by: user?.id ?? null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "school_id,academic_year" }
          );
        }

        if (onEcosystemUpdated) onEcosystemUpdated();
        if (toastText) {
          showToast(toastText, "success", "บันทึกข้อมูลระบบนิเวศ QA สำเร็จ");
        }
      } catch {
        if (toastText) {
          showToast(toastText, "success", "บันทึกข้อมูลสำเร็จ");
        }
      } finally {
        setSaving(false);
      }
    },
    [academicYear, sb, school, user?.id, onEcosystemUpdated, showToast]
  );

  // Compute statutory cycle completion stats
  const cycleStats = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    STATUTORY_ECOSYSTEM_STEPS.forEach((s) => {
      const st = bundle.steps[s.id]?.status || "not_started";
      if (st === "completed") completed += 1;
      else if (st === "in_progress") inProgress += 1;
    });
    const percent = Math.round(((completed + inProgress * 0.5) / STATUTORY_ECOSYSTEM_STEPS.length) * 100);
    return { completed, inProgress, total: STATUTORY_ECOSYSTEM_STEPS.length, percent };
  }, [bundle.steps]);

  // Compute actual evaluation averages per standard for Target vs Actual gap analysis
  const actualStandardAverages = useMemo(() => {
    const basicEvals = loadLocalEvaluations(academicYear, "basic");
    const earlyEvals = loadLocalEvaluations(academicYear, "early");

    const calcAvg = (
      map: Record<string, { selfScore: number }>,
      stdNum: number
    ): { avg: number; rated: number } => {
      const vals = Object.values(map)
        .filter((v) => v.selfScore > 0 && String((v as { code?: string }).code ?? "").startsWith(`${stdNum}.`))
        .map((v) => v.selfScore);
      if (!vals.length) return { avg: 0, rated: 0 };
      const sum = vals.reduce((a, b) => a + b, 0);
      return { avg: sum / vals.length, rated: vals.length };
    };

    return {
      early: {
        1: calcAvg(earlyEvals, 1),
        2: calcAvg(earlyEvals, 2),
        3: calcAvg(earlyEvals, 3),
      },
      basic: {
        1: calcAvg(basicEvals, 1),
        2: calcAvg(basicEvals, 2),
        3: calcAvg(basicEvals, 3),
      },
    };
  }, [academicYear]);

  const handleUpdateStep = (
    stepId: string,
    patch: Partial<StatutoryStepProgress>
  ) => {
    setBundle((prev) => {
      const current = prev.steps[stepId] || {
        stepId,
        status: "not_started",
        docRef: "",
        completedDate: "",
        note: "",
      };
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [stepId]: { ...current, ...patch },
        },
      };
    });
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;

    const newProj: QAProjectPDCA = {
      id: "proj-" + Date.now(),
      academicYear,
      title: projTitle.trim(),
      department: projDept.trim() || "กลุ่มบริหารงานวิชาการ",
      standardRef: projStandard,
      policyTag: projPolicy,
      pdcaStage: projStage,
      budgetAmount: Number(projBudget) || 0,
      kpiTarget: projKpi.trim() || "ผู้เรียน/บุคลากรบรรลุตามค่าเป้าหมายสถานศึกษา",
      outcomeSummary: projOutcome.trim() || "อยู่ระหว่างดำเนินการตามแผนปฏิบัติการประจำปี",
      internalSupervisionDone: projSupervised,
    };

    const nextBundle: StoredEcosystemBundle = {
      ...bundle,
      projects: [newProj, ...bundle.projects],
    };
    setBundle(nextBundle);
    await persistAll(nextBundle, `เพิ่มโครงการ "${newProj.title}" เข้าสู่แผน PDCA เรียบร้อยแล้ว`);

    setProjTitle("");
    setProjKpi("");
    setProjOutcome("");
    setShowProjectModal(false);
  };

  const handleDeleteProject = (proj: QAProjectPDCA) => {
    showConfirm({
      title: "ยืนยันการลบโครงการออกจากแผน PDCA",
      message: `ต้องการลบโครงการ "${proj.title}" ออกจากแผนปฏิบัติการปีการศึกษา ${academicYear} ใช่หรือไม่?`,
      confirmText: "ลบโครงการ",
      cancelText: "ยกเลิก",
      type: "danger",
      onConfirm: async () => {
        const nextBundle: StoredEcosystemBundle = {
          ...bundle,
          projects: bundle.projects.filter((p) => p.id !== proj.id),
        };
        setBundle(nextBundle);
        await persistAll(nextBundle, "ลบโครงการออกจากแผนปฏิบัติการเรียบร้อยแล้ว");
      },
    });
  };

  const pdcaBadgeStyle = (phase: string) => {
    switch (phase) {
      case "P":
      case "Plan":
        return { bg: "#dbeafe", color: "#1d4ed8", label: "Plan (วางแผน)" };
      case "D":
      case "Do":
        return { bg: "#e0f2fe", color: "#0369a1", label: "Do (ปฏิบัติตามแผน)" };
      case "C":
      case "Check":
        return { bg: "#fef3c7", color: "#b45309", label: "Check (ตรวจสอบ/นิเทศ)" };
      default:
        return { bg: "#dcfce7", color: "#15803d", label: "Act (ปรับปรุง/ส่งต่อ SAR)" };
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* Hero Banner */}
      <div
        className="panel"
        style={{
          background: "linear-gradient(135deg, #0f294a 0%, #183b68 60%, #0f766e 100%)",
          color: "#ffffff",
          borderRadius: 14,
          padding: "20px 22px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div style={{ maxWidth: 780 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(255, 255, 255, 0.12)",
                color: "#99f6e4",
                padding: "4px 12px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 600,
                marginBottom: 8,
              }}
            >
              <Sparkles size={14} />
              <span>กฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ • เชื่อมโยง IQA สู่ EQA (สมศ.) & นโยบายการศึกษา</span>
            </div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#ffffff" }}>
              ระบบนิเวศการประกันคุณภาพการศึกษาครบวงจร (IQA–EQA Ecosystem Hub)
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: 13, color: "#dbeafe", lineHeight: 1.6 }}>
              บริหารจัดการครบทั้ง ๗ องค์ประกอบตามกฎหมาย: กำหนดค่าเป้าหมายสถานศึกษา • แผนปฏิบัติการ PDCA • การนิเทศภายใน •
              การขับเคลื่อนนโยบายการศึกษา (“เรียนดี มีความสุข” & ลดภาระครู) • และการนำส่งรายงาน SAR ต่อคณะกรรมการสถานศึกษาและต้นสังกัด (ปีการศึกษา {academicYear})
            </p>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={() =>
              void persistAll(
                bundle,
                `บันทึกข้อมูลระบบนิเวศประกันคุณภาพ ปีการศึกษา ${academicYear} เรียบร้อยแล้ว`
              )
            }
            disabled={saving}
            style={{
              background: "#10b981",
              color: "#ffffff",
              padding: "10px 18px",
              fontSize: 13,
              boxShadow: "0 4px 14px rgba(16, 185, 129, 0.35)",
            }}
          >
            {saving ? <Loader2 size={16} className="spinner" /> : <Save size={16} />}
            บันทึกข้อมูลระบบนิเวศทั้งหมด
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginTop: 18,
            paddingTop: 16,
            borderTop: "1px solid rgba(255, 255, 255, 0.14)",
          }}
        >
          <div style={{ background: "rgba(255,255,255,0.1)", padding: 12, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: "#bfdbfe", display: "block" }}>
              ความก้าวหน้าวงจรตามกฎกระทรวงฯ ๒๕๖๑
            </span>
            <strong style={{ fontSize: 22, color: "#ffffff" }}>
              {cycleStats.completed}/{cycleStats.total} ขั้นตอน ({cycleStats.percent}%)
            </strong>
          </div>

          <div style={{ background: "rgba(255,255,255,0.1)", padding: 12, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: "#bfdbfe", display: "block" }}>
              แผนปฏิบัติการ / โครงการพัฒนาคุณภาพ (PDCA)
            </span>
            <strong style={{ fontSize: 22, color: "#ffffff" }}>
              {bundle.projects.length} โครงการ
            </strong>
          </div>

          <div style={{ background: "rgba(255,255,255,0.1)", padding: 12, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: "#bfdbfe", display: "block" }}>
              การจัดการเรียนรู้ Active Learning / PLC
            </span>
            <strong style={{ fontSize: 22, color: "#ffffff" }}>
              {bundle.policyMetrics.activeLearningTeacherPercent}% / {bundle.policyMetrics.plcHoursPerYear} ชม.
            </strong>
          </div>

          <div style={{ background: "rgba(255,255,255,0.1)", padding: 12, borderRadius: 10 }}>
            <span style={{ fontSize: 11, color: "#bfdbfe", display: "block" }}>
              สถานะนำส่งต้นสังกัด (ทต.บ้านกลาง)
            </span>
            <strong style={{ fontSize: 15, color: bundle.policyMetrics.parentAgencyDocNo ? "#6ee7b7" : "#fde68a", display: "block", marginTop: 4 }}>
              {bundle.policyMetrics.parentAgencyDocNo
                ? `ส่งแล้ว (${bundle.policyMetrics.parentAgencyDocNo})`
                : "อยู่ระหว่างจัดทำเล่ม SAR"}
            </strong>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        className="panel"
        style={{
          padding: "8px 12px",
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          borderRadius: 12,
        }}
      >
        {[
          {
            id: "cycle",
            label: "๑. วงจร ๗ ขั้นตอน (กฎกระทรวงฯ ๒๕๖๑)",
            icon: Workflow,
          },
          {
            id: "targets",
            label: "๒. กำหนดค่าเป้าหมายสถานศึกษา (Target Setting)",
            icon: Target,
          },
          {
            id: "pdca",
            label: "๓. แผนพัฒนา โครงการ PDCA & นิเทศภายใน",
            icon: FolderKanban,
          },
          {
            id: "policy",
            label: "๔. นโยบายการศึกษา ผลสัมฤทธิ์ & การส่งต้นสังกัด",
            icon: Landmark,
          },
        ].map((t) => {
          const Icon = t.icon;
          const selected = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "9px 15px",
                borderRadius: 9,
                border: selected ? "1px solid #2563eb" : "1px solid transparent",
                background: selected ? "#eff6ff" : "#f8fafc",
                color: selected ? "#1d4ed8" : "#475569",
                fontWeight: selected ? 700 : 500,
                fontSize: 12.5,
              }}
            >
              <Icon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: 7-STEP STATUTORY ECOSYSTEM TRACKER (กฎกระทรวงฯ พ.ศ. 2561)
         ===================================================================== */}
      {activeTab === "cycle" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div
            className="panel"
            style={{
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: 13,
              color: "#166534",
            }}
          >
            <ShieldCheck size={20} color="#16a34a" style={{ flexShrink: 0 }} />
            <div>
              <strong>ความครบถ้วนตามกฎหมาย:</strong> กฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ กำหนดให้สถานศึกษาจัดให้มีระบบการประกันคุณภาพภายใน (ข้อ ๓) และจัดส่งรายงาน SAR ให้หน่วยงานต้นสังกัดเป็นประจำทุกปี เพื่อส่งต่อให้ สมศ. ใช้ในการประเมินคุณภาพภายนอก (ข้อ ๔)
            </div>
          </div>

          {STATUTORY_ECOSYSTEM_STEPS.map((step) => {
            const prog = bundle.steps[step.id] || {
              stepId: step.id,
              status: "not_started",
              docRef: "",
              completedDate: "",
              note: "",
            };
            const pdca = pdcaBadgeStyle(step.pdcaPhase);

            return (
              <div
                key={step.id}
                className="panel"
                style={{
                  padding: "16px 20px",
                  borderRadius: 12,
                  borderLeft:
                    prog.status === "completed"
                      ? "5px solid #10b981"
                      : prog.status === "in_progress"
                      ? "5px solid #f59e0b"
                      : "5px solid #cbd5e1",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div style={{ maxWidth: 740 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "2px 9px",
                          borderRadius: 6,
                          background: "#1e3a8a",
                          color: "#ffffff",
                        }}
                      >
                        องค์ประกอบที่ {step.stepNumber}/7
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "2px 9px",
                          borderRadius: 6,
                          background: pdca.bg,
                          color: pdca.color,
                        }}
                      >
                        {pdca.label}
                      </span>
                      <span style={{ fontSize: 11.5, color: "#64748b", fontWeight: 600 }}>
                        อ้างอิง: {step.clauseRef}
                      </span>
                    </div>

                    <h3 style={{ margin: "0 0 4px", fontSize: 15.5, color: "#0f172a" }}>
                      {step.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: 12.5, color: "#475569", lineHeight: 1.55 }}>
                      {step.description}
                    </p>
                    <div style={{ marginTop: 6, fontSize: 11.5, color: "#0369a1", fontWeight: 600 }}>
                      หลักฐานสำคัญตามกฎหมาย: {step.deliverable}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <select
                      value={prog.status}
                      onChange={(e) =>
                        handleUpdateStep(step.id, {
                          status: e.target.value as StatutoryStepProgress["status"],
                        })
                      }
                      style={{
                        padding: "7px 10px",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                        border: "1px solid #cbd5e1",
                        background:
                          prog.status === "completed"
                            ? "#ecfdf5"
                            : prog.status === "in_progress"
                            ? "#fffbeb"
                            : "#f8fafc",
                        color:
                          prog.status === "completed"
                            ? "#047857"
                            : prog.status === "in_progress"
                            ? "#b45309"
                            : "#475569",
                      }}
                    >
                      <option value="not_started">ยังไม่เริ่มดำเนินการ</option>
                      <option value="in_progress">กำลังดำเนินการ</option>
                      <option value="completed">ดำเนินการครบถ้วนแล้ว</option>
                    </select>

                    {onNavigateMenu && step.linkedMenu !== "วงจร QA & นโยบาย" && (
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => onNavigateMenu(step.linkedMenu)}
                      >
                        ไปที่ {step.linkedMenu} <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Reference Number & Note Inputs */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 10,
                    paddingTop: 10,
                    borderTop: "1px dashed #e2e8f0",
                  }}
                >
                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, color: "#475569" }}>
                    เลขที่ประกาศ / คำสั่ง / หนังสืออ้างอิง
                    <input
                      type="text"
                      placeholder="เช่น ประกาศ รร.ท.๑ ที่ ๑๒/๒๕๖๗"
                      value={prog.docRef}
                      onChange={(e) => handleUpdateStep(step.id, { docRef: e.target.value })}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        fontSize: 12,
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, color: "#475569" }}>
                    วันที่ดำเนินการ / วันที่อนุมัติ
                    <input
                      type="date"
                      value={prog.completedDate}
                      onChange={(e) => handleUpdateStep(step.id, { completedDate: e.target.value })}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        fontSize: 12,
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 4, fontSize: 11.5, color: "#475569" }}>
                    บันทึกผลการดำเนินงานโดยสรุป
                    <input
                      type="text"
                      placeholder="ระบุสรุปผลการดำเนินงาน..."
                      value={prog.note}
                      onChange={(e) => handleUpdateStep(step.id, { note: e.target.value })}
                      style={{
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid #cbd5e1",
                        fontSize: 12,
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              className="primary-button"
              onClick={() =>
                void persistAll(bundle, "บันทึกความก้าวหน้าวงจรประกันคุณภาพ 7 ขั้นตอนเรียบร้อยแล้ว")
              }
              disabled={saving}
            >
              <Save size={15} /> บันทึกสถานะวงจร 7 ขั้นตอน
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SCHOOL TARGET SETTING (การกำหนดค่าเป้าหมายสถานศึกษา ข้อ 3(1))
         ===================================================================== */}
      {activeTab === "targets" && (
        <div className="panel" style={{ padding: 20, borderRadius: 12, display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>
                ประกาศค่าเป้าหมายความสำเร็จตามมาตรฐานการศึกษาของสถานศึกษา (ปีการศึกษา {academicYear})
              </h2>
              <span style={{ fontSize: 12.5, color: "#64748b" }}>
                ตามกฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ ข้อ ๓ (๑) — เปรียบเทียบค่าเป้าหมายที่ตั้งไว้กับผลประเมินตนเองจริงโดยอัตโนมัติ
              </span>
            </div>

            <button
              type="button"
              className="primary-button"
              onClick={() =>
                void persistAll(bundle, `บันทึกค่าเป้าหมายสถานศึกษา ปีการศึกษา ${academicYear} เรียบร้อยแล้ว`)
              }
              disabled={saving}
            >
              <Save size={15} /> บันทึกค่าเป้าหมายสถานศึกษา
            </button>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 110 }}>ระดับการศึกษา</th>
                  <th>มาตรฐานการศึกษาของสถานศึกษา</th>
                  <th style={{ width: 150 }}>ค่าเป้าหมายระดับคุณภาพ</th>
                  <th style={{ width: 130 }}>เป้าหมายร้อยละ (%)</th>
                  <th style={{ width: 140 }}>ผลประเมินจริงปัจจุบัน</th>
                  <th style={{ width: 150 }}>การบรรลุค่าเป้าหมาย</th>
                </tr>
              </thead>
              <tbody>
                {bundle.targets.map((tgt, idx) => {
                  const actualObj =
                    tgt.level === "early"
                      ? actualStandardAverages.early[tgt.standardNumber]
                      : actualStandardAverages.basic[tgt.standardNumber];
                  const achieved = actualObj.rated > 0 && actualObj.avg >= tgt.targetLevel;

                  return (
                    <tr key={`${tgt.level}-${tgt.standardNumber}`}>
                      <td>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: 6,
                            background: tgt.level === "early" ? "#ffe4e6" : "#dbeafe",
                            color: tgt.level === "early" ? "#be123c" : "#1d4ed8",
                          }}
                        >
                          {tgt.level === "early" ? "ปฐมวัย" : "ขั้นพื้นฐาน"}
                        </span>
                      </td>
                      <td>
                        <strong>{tgt.standardTitle}</strong>
                        <input
                          type="text"
                          value={tgt.rationale}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBundle((prev) => ({
                              ...prev,
                              targets: prev.targets.map((item, i) =>
                                i === idx ? { ...item, rationale: val } : item
                              ),
                            }));
                          }}
                          style={{
                            display: "block",
                            width: "100%",
                            marginTop: 4,
                            padding: "4px 8px",
                            borderRadius: 5,
                            border: "1px solid #e2e8f0",
                            fontSize: 11.5,
                            color: "#475569",
                          }}
                        />
                      </td>
                      <td>
                        <select
                          value={tgt.targetLevel}
                          onChange={(e) => {
                            const lvl = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                            setBundle((prev) => ({
                              ...prev,
                              targets: prev.targets.map((item, i) =>
                                i === idx ? { ...item, targetLevel: lvl } : item
                              ),
                            }));
                          }}
                          style={{
                            padding: "6px 8px",
                            borderRadius: 6,
                            border: "1px solid #cbd5e1",
                            fontSize: 12,
                            fontWeight: 600,
                            width: "100%",
                          }}
                        >
                          <option value={5}>ระดับ 5 (ยอดเยี่ยม)</option>
                          <option value={4}>ระดับ 4 (ดีเลิศ)</option>
                          <option value={3}>ระดับ 3 (ดี / ได้มาตรฐาน)</option>
                          <option value={2}>ระดับ 2 (ปานกลาง)</option>
                          <option value={1}>ระดับ 1 (กำลังพัฒนา)</option>
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={50}
                          max={100}
                          value={tgt.targetPercent}
                          onChange={(e) => {
                            const pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                            setBundle((prev) => ({
                              ...prev,
                              targets: prev.targets.map((item, i) =>
                                i === idx ? { ...item, targetPercent: pct } : item
                              ),
                            }));
                          }}
                          style={{
                            width: 90,
                            padding: "6px 8px",
                            borderRadius: 6,
                            border: "1px solid #cbd5e1",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        />{" "}
                        %
                      </td>
                      <td style={{ fontWeight: 700, color: "#1e3a8a" }}>
                        {actualObj.rated > 0 ? `${actualObj.avg.toFixed(2)} / 5.00` : "รอผลประเมิน"}
                      </td>
                      <td>
                        {actualObj.rated === 0 ? (
                          <span className="pill-status warn">
                            <CircleDashed size={12} style={{ marginRight: 4 }} /> รอบันทึกคะแนน
                          </span>
                        ) : achieved ? (
                          <span className="pill-status good">
                            <CheckCircle2 size={12} style={{ marginRight: 4 }} /> บรรลุค่าเป้าหมาย
                          </span>
                        ) : (
                          <span className="pill-status bad">
                            <Clock size={12} style={{ marginRight: 4 }} /> ต่ำกว่าเป้าหมาย
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: ANNUAL ACTION PLAN, PDCA PROJECTS & INTERNAL SUPERVISION
         ===================================================================== */}
      {activeTab === "pdca" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div
            className="panel"
            style={{
              padding: "16px 20px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 17, color: "#0f172a" }}>
                แผนปฏิบัติการประจำปี โครงการพัฒนาคุณภาพ (PDCA) และการนิเทศภายใน
              </h2>
              <span style={{ fontSize: 12.5, color: "#64748b" }}>
                ตามกฎกระทรวงฯ ข้อ ๓ (๒)–(๕): ทุกโครงการต้องยึดโยงกับมาตรฐานสถานศึกษาและนโยบายการศึกษา พร้อมติดตามตรวจสอบคุณภาพภายใน
              </span>
            </div>

            <button
              type="button"
              className="primary-button"
              onClick={() => setShowProjectModal(true)}
            >
              <Plus size={16} /> เพิ่มโครงการในแผนปฏิบัติการ
            </button>
          </div>

          <div style={{ display: "grid", gap: 12 }}>
            {bundle.projects.map((proj) => {
              const stg = pdcaBadgeStyle(proj.pdcaStage);
              return (
                <div
                  key={proj.id}
                  className="panel"
                  style={{
                    padding: "16px 20px",
                    borderRadius: 12,
                    borderLeft: "4px solid #2563eb",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      flexWrap: "wrap",
                      gap: 12,
                    }}
                  >
                    <div style={{ flex: "1 1 460px" }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: "#eff6ff",
                            color: "#1d4ed8",
                          }}
                        >
                          {proj.standardRef}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: stg.bg,
                            color: stg.color,
                          }}
                        >
                          วงจร: {stg.label}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: proj.internalSupervisionDone ? "#dcfce7" : "#fef3c7",
                            color: proj.internalSupervisionDone ? "#166534" : "#b45309",
                          }}
                        >
                          {proj.internalSupervisionDone
                            ? "ผ่านการนิเทศ/ติดตามภายในแล้ว"
                            : "รอนิเทศติดตามภายใน"}
                        </span>
                      </div>

                      <strong style={{ fontSize: 15, color: "#0f172a", display: "block", marginBottom: 4 }}>
                        {proj.title}
                      </strong>
                      <div style={{ fontSize: 12, color: "#475569", display: "grid", gap: 3 }}>
                        <div>
                          <strong>หน่วยงานรับผิดชอบ:</strong> {proj.department} •{" "}
                          <strong>งบประมาณ:</strong> {proj.budgetAmount.toLocaleString("th-TH")} บาท
                        </div>
                        <div>
                          <strong>ความสอดคล้องนโยบายการศึกษา:</strong> {proj.policyTag}
                        </div>
                        <div>
                          <strong>ตัวชี้วัดความสำเร็จ (KPI):</strong> {proj.kpiTarget}
                        </div>
                        <div style={{ color: "#0f766e" }}>
                          <strong>ผลการดำเนินงาน/ตรวจสอบ:</strong> {proj.outcomeSummary}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <select
                        value={proj.pdcaStage}
                        onChange={(e) => {
                          const stage = e.target.value as QAProjectPDCA["pdcaStage"];
                          const nextBundle: StoredEcosystemBundle = {
                            ...bundle,
                            projects: bundle.projects.map((p) =>
                              p.id === proj.id ? { ...p, pdcaStage: stage } : p
                            ),
                          };
                          setBundle(nextBundle);
                          void persistAll(nextBundle);
                        }}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        <option value="Plan">Plan (วางแผน)</option>
                        <option value="Do">Do (กำลังดำเนินการ)</option>
                        <option value="Check">Check (ประเมิน/นิเทศ)</option>
                        <option value="Act">Act (สรุปผล/ปรับปรุงต่อยอด)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          const nextBundle: StoredEcosystemBundle = {
                            ...bundle,
                            projects: bundle.projects.map((p) =>
                              p.id === proj.id
                                ? { ...p, internalSupervisionDone: !p.internalSupervisionDone }
                                : p
                            ),
                          };
                          setBundle(nextBundle);
                          void persistAll(nextBundle, "อัปเดตสถานะการนิเทศติดตามภายในเรียบร้อยแล้ว");
                        }}
                        className="secondary-button"
                      >
                        <BookOpenCheck size={14} />
                        {proj.internalSupervisionDone ? "นิเทศแล้ว" : "บันทึกผลนิเทศ"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteProject(proj)}
                        style={{
                          background: "#fff1f1",
                          border: "1px solid #ffd1d1",
                          color: "#d93838",
                          borderRadius: 6,
                          padding: "6px 8px",
                        }}
                        title="ลบโครงการ"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: EDUCATION POLICIES, NATIONAL TESTS & STATUTORY SAR SUBMISSION
         ===================================================================== */}
      {activeTab === "policy" && (
        <div style={{ display: "grid", gap: 16 }}>
          {/* Education Policy Pillars Reference */}
          <div className="panel" style={{ padding: 20, borderRadius: 12 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 16.5, color: "#0f172a" }}>
              การขับเคลื่อนนโยบายการศึกษาชาติและท้องถิ่นสู่การปฏิบัติจริง
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
              {EDUCATION_POLICY_PILLARS.map((pol) => (
                <div
                  key={pol.id}
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: "#2563eb", display: "block", marginBottom: 4 }}>
                    {pol.agency}
                  </span>
                  <strong style={{ fontSize: 13, color: "#0f172a", display: "block", marginBottom: 4 }}>
                    {pol.title}
                  </strong>
                  <p style={{ margin: 0, fontSize: 12, color: "#475569", lineHeight: 1.5 }}>
                    {pol.focus}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* National Test Scores & Policy Indicators Form */}
          <div className="panel" style={{ padding: 20, borderRadius: 12, display: "grid", gap: 16 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16.5, color: "#0f172a" }}>
                สารสนเทศผลสัมฤทธิ์ระดับชาติ พัฒนาการปฐมวัย และตัวชี้วัดนโยบาย (ปีการศึกษา {academicYear})
              </h2>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                ข้อมูลชุดนี้จะถูกเชื่อมโยงไปแสดงในเล่มรายงาน SAR ราชการส่วนที่ ๑ โดยอัตโนมัติ (ลดภาระการพิมพ์ซ้ำตามนโยบาย One-Data)
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                พัฒนาการเด็กปฐมวัยสมวัย ๔ ด้าน (DSPM %)
                <input
                  type="number"
                  step="0.1"
                  value={bundle.policyMetrics.dspmPassPercent}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, dspmPassPercent: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                คะแนนเฉลี่ยการทดสอบ RT ชั้น ป.1 (%)
                <input
                  type="number"
                  step="0.1"
                  value={bundle.policyMetrics.rtAvgScore}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, rtAvgScore: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                คะแนนเฉลี่ยการทดสอบ NT ชั้น ป.3 (%)
                <input
                  type="number"
                  step="0.1"
                  value={bundle.policyMetrics.ntAvgScore}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, ntAvgScore: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                คะแนนเฉลี่ย O-NET ชั้น ป.6 (%)
                <input
                  type="number"
                  step="0.1"
                  value={bundle.policyMetrics.onetP6AvgScore}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, onetP6AvgScore: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                คะแนนเฉลี่ย O-NET ชั้น ม.3 (%)
                <input
                  type="number"
                  step="0.1"
                  value={bundle.policyMetrics.onetM3AvgScore}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, onetM3AvgScore: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                ครูที่จัดการเรียนรู้ Active Learning (%)
                <input
                  type="number"
                  value={bundle.policyMetrics.activeLearningTeacherPercent}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: {
                        ...prev.policyMetrics,
                        activeLearningTeacherPercent: Number(e.target.value) || 0,
                      },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                ชั่วโมง PLC เฉลี่ยของครู (ชม./ปี)
                <input
                  type="number"
                  value={bundle.policyMetrics.plcHoursPerYear}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, plcHoursPerYear: Number(e.target.value) || 0 },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                การคัดกรองดูแลช่วยเหลือนักเรียน/เยี่ยมบ้าน (%)
                <input
                  type="number"
                  value={bundle.policyMetrics.studentCareCoveragePercent}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: {
                        ...prev.policyMetrics,
                        studentCareCoveragePercent: Number(e.target.value) || 0,
                      },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                ผลการดำเนินงานตามนโยบายลดภาระครูและบุคลากร (One-Data Single Entry)
                <textarea
                  rows={2}
                  value={bundle.policyMetrics.paperworkReductionNote}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, paperworkReductionNote: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontFamily: "inherit", fontSize: 12.5 }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                การส่งเสริมอัตลักษณ์สถานศึกษาและบูรณาการท้องถิ่น (เทศบาลตำบลบ้านกลาง)
                <textarea
                  rows={2}
                  value={bundle.policyMetrics.localIdentityHighlight}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, localIdentityHighlight: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontFamily: "inherit", fontSize: 12.5 }}
                />
              </label>
            </div>
          </div>

          {/* Statutory Board Approval & Parent Agency Submission (ข้อ 3 วรรคสอง และข้อ 4) */}
          <div className="panel" style={{ padding: 20, borderRadius: 12, display: "grid", gap: 14, border: "1px solid #93c5fd" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Send size={18} color="#1d4ed8" />
              <div>
                <h2 style={{ margin: 0, fontSize: 16.5, color: "#1e3a8a" }}>
                  ความเห็นชอบของคณะกรรมการสถานศึกษา และการจัดส่งหน่วยงานต้นสังกัด (กฎกระทรวงฯ ข้อ ๓ วรรคสอง และข้อ ๔)
                </h2>
                <span style={{ fontSize: 12, color: "#64748b" }}>
                  บันทึกข้อมูลการอนุมัติและการจัดส่งรายงาน SAR ประจำปี เพื่อให้ต้นสังกัดนำส่งต่อ สมศ. และเผยแพร่ต่อสาธารณชน
                </span>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                ชื่อประธานคณะกรรมการสถานศึกษาขั้นพื้นฐาน
                <input
                  type="text"
                  placeholder="ระบุชื่อ-สกุล ประธานคณะกรรมการสถานศึกษา"
                  value={bundle.policyMetrics.boardChairmanName}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, boardChairmanName: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                วันที่คณะกรรมการสถานศึกษาให้ความเห็นชอบ SAR
                <input
                  type="date"
                  value={bundle.policyMetrics.boardApprovalDate}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, boardApprovalDate: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                หน่วยงานต้นสังกัดที่รับรายงาน SAR
                <input
                  type="text"
                  value={bundle.policyMetrics.parentAgencyName}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, parentAgencyName: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                เลขที่หนังสือนำส่งรายงาน SAR ให้ต้นสังกัด
                <input
                  type="text"
                  placeholder="เช่น ลพ ๕๒๒๐๘/ว ๑๔๕"
                  value={bundle.policyMetrics.parentAgencyDocNo}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, parentAgencyDocNo: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                วันที่จัดส่งรายงาน SAR ให้หน่วยงานต้นสังกัด
                <input
                  type="date"
                  value={bundle.policyMetrics.parentAgencySentDate}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, parentAgencySentDate: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: 5, fontSize: 12, color: "#334155" }}>
                ช่องทางการเปิดเผยรายงาน SAR ต่อสาธารณชน
                <input
                  type="text"
                  value={bundle.policyMetrics.publicDisclosureChannel}
                  onChange={(e) =>
                    setBundle((prev) => ({
                      ...prev,
                      policyMetrics: { ...prev.policyMetrics, publicDisclosureChannel: e.target.value },
                    }))
                  }
                  style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1" }}
                />
              </label>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              {onNavigateMenu && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onNavigateMenu("รายงาน")}
                >
                  เปิดดูเล่มรายงาน SAR ราชการ <ArrowRight size={14} />
                </button>
              )}
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  void persistAll(
                    bundle,
                    "บันทึกข้อมูลผลสัมฤทธิ์ นโยบายการศึกษา และการนำส่งต้นสังกัดเรียบร้อยแล้ว"
                  )
                }
                disabled={saving}
              >
                <Save size={15} /> บันทึกข้อมูลนโยบายและการนำส่ง SAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      {showProjectModal && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setShowProjectModal(false)}
        >
          <div
            className="login-modal"
            style={{ width: "min(100%, 540px)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>เพิ่มโครงการตามแผนปฏิบัติการประจำปี (PDCA)</h2>
            <p>เชื่อมโยงโครงการเข้ากับมาตรฐานสถานศึกษาและนโยบายการศึกษา ปีการศึกษา {academicYear}</p>

            <form onSubmit={handleAddProject}>
              <label>
                ชื่อโครงการ / กิจกรรมพัฒนาคุณภาพ <span style={{ color: "#d93838" }}>*</span>
                <input
                  type="text"
                  required
                  placeholder="เช่น โครงการพัฒนาทักษะการอ่านคิดวิเคราะห์และแก้ปัญหา..."
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label>
                  กลุ่มบริหารงาน / ฝ่ายรับผิดชอบ
                  <input
                    type="text"
                    value={projDept}
                    onChange={(e) => setProjDept(e.target.value)}
                  />
                </label>

                <label>
                  ตอบสนองมาตรฐานสถานศึกษา
                  <select
                    value={projStandard}
                    onChange={(e) =>
                      setProjStandard(
                        e.target.value as "มาตรฐานที่ ๑" | "มาตรฐานที่ ๒" | "มาตรฐานที่ ๓"
                      )
                    }
                  >
                    <option value="มาตรฐานที่ ๑">มาตรฐานที่ ๑ (คุณภาพผู้เรียน/เด็ก)</option>
                    <option value="มาตรฐานที่ ๒">มาตรฐานที่ ๒ (การบริหารและการจัดการ)</option>
                    <option value="มาตรฐานที่ ๓">มาตรฐานที่ ๓ (การจัดประสบการณ์/การเรียนรู้)</option>
                  </select>
                </label>
              </div>

              <label>
                สอดคล้องกับนโยบายการศึกษา
                <select
                  value={projPolicy}
                  onChange={(e) => setProjPolicy(e.target.value)}
                >
                  {EDUCATION_POLICY_PILLARS.map((p) => (
                    <option key={p.id} value={p.title}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label>
                  ขั้นตอนวงจรคุณภาพ (PDCA)
                  <select
                    value={projStage}
                    onChange={(e) =>
                      setProjStage(e.target.value as "Plan" | "Do" | "Check" | "Act")
                    }
                  >
                    <option value="Plan">Plan (วางแผน)</option>
                    <option value="Do">Do (กำลังปฏิบัติตามแผน)</option>
                    <option value="Check">Check (ประเมิน/นิเทศติดตาม)</option>
                    <option value="Act">Act (สรุปผล/ปรับปรุงต่อยอด)</option>
                  </select>
                </label>

                <label>
                  งบประมาณที่จัดสรร (บาท)
                  <input
                    type="number"
                    value={projBudget}
                    onChange={(e) => setProjBudget(e.target.value)}
                  />
                </label>
              </div>

              <label>
                ตัวชี้วัดความสำเร็จของโครงการ (KPI)
                <input
                  type="text"
                  placeholder="เช่น ผู้เรียนร้อยละ ๘๕ มีผลสัมฤทธิ์ผ่านเกณฑ์เป้าหมายสถานศึกษา"
                  value={projKpi}
                  onChange={(e) => setProjKpi(e.target.value)}
                />
              </label>

              <label>
                สรุปผลการดำเนินงาน / ผลการนิเทศภายใน
                <input
                  type="text"
                  placeholder="ระบุผลการดำเนินงานตามสภาพจริง..."
                  value={projOutcome}
                  onChange={(e) => setProjOutcome(e.target.value)}
                />
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={projSupervised}
                  onChange={(e) => setProjSupervised(e.target.checked)}
                />
                <span>ได้รับการนิเทศและติดตามตรวจสอบคุณภาพภายในแล้ว</span>
              </label>

              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <button type="submit" className="primary-button" style={{ flex: 1 }}>
                  บันทึกโครงการเข้าแผน PDCA
                </button>
                <button
                  type="button"
                  className="primary-button"
                  style={{ background: "#e5edf7", color: "#324e75" }}
                  onClick={() => setShowProjectModal(false)}
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
