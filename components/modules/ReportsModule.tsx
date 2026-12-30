"use client";

import { useState, useEffect, useMemo, Fragment } from "react";
import {
  Printer,
  Download,
  GraduationCap,
  BookOpen,
  Sparkles,
  FileCheck2,
} from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import type { School, Indicator } from "@/types/database";
import { useNotification } from "@/components/ui/NotificationProvider";
import {
  EARLY_CHILDHOOD_STANDARDS,
  EARLY_CHILDHOOD_INDICATORS,
  BASIC_EDUCATION_STANDARDS,
  BASIC_EDUCATION_INDICATORS,
  evaluateStandardStatus,
  FEEDBACK_CATEGORIES,
} from "@/lib/qa-framework";
import {
  loadLocalEvaluations,
  unpackImprovementFields,
  type SavedIndicatorEvaluation,
} from "@/lib/evaluation-store";
import {
  loadEcosystemBundle,
  type StoredEcosystemBundle,
} from "@/lib/qa-ecosystem";

interface ReportsModuleProps {
  school?: School | null;
  academicYear?: string;
  indicators?: Indicator[];
  client?: SupabaseClient | null;
}

export function ReportsModule({
  school,
  academicYear = "2567",
  client,
}: ReportsModuleProps) {
  const { showToast } = useNotification();
  const sb = client ?? getSupabase();

  const [levelTab, setLevelTab] = useState<"early" | "basic">("basic");
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const schoolName = school?.name ?? "โรงเรียนเทศบาล ๑ บ้านกลาง";
  const affiliation = school?.affiliation ?? "สังกัดเทศบาลตำบลบ้านกลาง กรมส่งเสริมการปกครองท้องถิ่น";
  const province = school?.province ?? "จังหวัดลำพูน";
  const district = school?.district ?? "อำเภอเมืองลำพูน";

  const standards = useMemo(() => {
    return levelTab === "early" ? EARLY_CHILDHOOD_STANDARDS : BASIC_EDUCATION_STANDARDS;
  }, [levelTab]);

  const indicators = useMemo(() => {
    return levelTab === "early" ? EARLY_CHILDHOOD_INDICATORS : BASIC_EDUCATION_INDICATORS;
  }, [levelTab]);

  // Rich evaluation map + attached evidence counts + statutory ecosystem bundle
  const [evalDetailsMap, setEvalDetailsMap] = useState<Record<string, SavedIndicatorEvaluation>>({});
  const [evidenceCountMap, setEvidenceCountMap] = useState<Record<string, number>>({});
  const [ecosystem, setEcosystem] = useState<StoredEcosystemBundle>(() =>
    loadEcosystemBundle(academicYear)
  );

  // Load evaluations, evidence counts & ecosystem bundle
  useEffect(() => {
    setEcosystem(loadEcosystemBundle(academicYear));
    // 1. Immediate load from local committed store
    const localSaved = loadLocalEvaluations(academicYear, levelTab);
    setEvalDetailsMap(localSaved);

    async function loadLiveReportData() {
      if (!sb) return;
      try {
        const isUuid = (val?: string | null) =>
          Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

        if (isUuid(school?.id)) {
          const { data: ecoRow } = await sb
            .from("qa_ecosystem_states")
            .select("steps_json, targets_json, projects_json, policy_metrics_json")
            .eq("school_id", school!.id)
            .eq("academic_year", academicYear)
            .maybeSingle();

          if (ecoRow) {
            const baseEco = loadEcosystemBundle(academicYear);
            setEcosystem({
              steps: { ...baseEco.steps, ...(ecoRow.steps_json ?? {}) },
              targets:
                Array.isArray(ecoRow.targets_json) && ecoRow.targets_json.length > 0
                  ? ecoRow.targets_json
                  : baseEco.targets,
              projects:
                Array.isArray(ecoRow.projects_json) && ecoRow.projects_json.length > 0
                  ? ecoRow.projects_json
                  : baseEco.projects,
              policyMetrics: { ...baseEco.policyMetrics, ...(ecoRow.policy_metrics_json ?? {}) },
            });
          }
        }

        const [cyclesRes, evRes] = await Promise.all([
          sb.from("evaluation_cycles").select("id, title").order("created_at", { ascending: false }),
          sb
            .from("evidence_records")
            .select("id, description, academic_year, evidence_links(indicators(code))"),
        ]);

        // Process evidence counts for selected academicYear & levelTab
        if (evRes.data) {
          const counts: Record<string, number> = {};
          (
            evRes.data as Array<{
              description?: string | null;
              academic_year?: string | null;
              evidence_links?: Array<{ indicators?: { code?: string } | null }> | null;
            }>
          ).forEach((ev) => {
            if (ev.academic_year && ev.academic_year !== academicYear) return;
            const tagCode = ev.description?.match(/\[ตัวชี้วัด:\s*([^\]]+)\]/)?.[1]?.trim();
            const rawCode = ev.evidence_links?.[0]?.indicators?.code || tagCode;
            if (!rawCode) return;
            const isEarlyEv = rawCode.startsWith("ปฐมวัย-");
            if (levelTab === "early" && isEarlyEv) {
              const clean = rawCode.replace(/^ปฐมวัย-/, "");
              counts[clean] = (counts[clean] || 0) + 1;
            } else if (levelTab === "basic" && !isEarlyEv) {
              counts[rawCode] = (counts[rawCode] || 0) + 1;
            }
          });
          setEvidenceCountMap(counts);
        }

        // Process evaluations scoped to cycle matching academicYear & levelTab
        if (cyclesRes.data && cyclesRes.data.length > 0) {
          const yearCycles = cyclesRes.data.filter((c: { title?: string }) =>
            c.title?.includes(academicYear)
          );
          const pool = yearCycles.length > 0 ? yearCycles : cyclesRes.data;
          const targetCycle =
            levelTab === "early"
              ? pool.find((c: { title?: string }) => c.title?.includes("ปฐมวัย"))
              : pool.find((c: { title?: string }) => !c.title?.includes("ปฐมวัย")) || pool[0];

          if (targetCycle?.id) {
            const { data: evals } = await sb
              .from("evaluations")
              .select(
                "self_score, evaluated_score, strengths, weaknesses, improvement_plan, status, indicators(code)"
              )
              .eq("evaluation_cycle_id", targetCycle.id);

            if (evals && evals.length > 0) {
              interface EvalQueryRow {
                self_score: number | string | null;
                evaluated_score?: number | string | null;
                strengths?: string | null;
                weaknesses?: string | null;
                improvement_plan?: string | null;
                status?: "draft" | "submitted" | "verified" | "approved" | null;
                indicators: { code?: string } | null;
              }
              const merged: Record<string, SavedIndicatorEvaluation> = { ...localSaved };
              (evals as unknown as EvalQueryRow[]).forEach((e) => {
                const rawCode = e.indicators?.code;
                if (!rawCode) return;
                const cleanCode = rawCode.replace(/^ปฐมวัย-/, "");
                const unpacked = unpackImprovementFields(e.improvement_plan);
                merged[cleanCode] = {
                  code: cleanCode,
                  selfScore: e.self_score ? Number(e.self_score) : merged[cleanCode]?.selfScore ?? 0,
                  evaluatedScore: e.evaluated_score ? Number(e.evaluated_score) : null,
                  strengths: e.strengths ?? merged[cleanCode]?.strengths ?? "",
                  weaknesses: e.weaknesses ?? merged[cleanCode]?.weaknesses ?? "",
                  improvementPlan:
                    unpacked.improvementPlan || merged[cleanCode]?.improvementPlan || "",
                  riskAssessment:
                    unpacked.riskAssessment || merged[cleanCode]?.riskAssessment || "",
                  bestPracticeNote:
                    unpacked.bestPracticeNote || merged[cleanCode]?.bestPracticeNote || "",
                  status: e.status ?? merged[cleanCode]?.status ?? "draft",
                };
              });
              setEvalDetailsMap(merged);
            }
          }
        }
      } catch (err) {
        console.warn("Could not load live evaluation summary for reports:", err);
      }
    }

    void loadLiveReportData();
  }, [sb, school, academicYear, levelTab]);

  // Calculate stats for each standard (including comparison with School Target per ข้อ 3(1))
  const standardsSummary = useMemo(() => {
    return standards.map((std) => {
      const stdNum = Number(std.code.replace(/\D/g, "")) as 1 | 2 | 3;
      const stdIndicators = indicators.filter((i) => i.code.startsWith(`${stdNum}.`));
      const scores = stdIndicators.map((i) => evalDetailsMap[i.code]?.selfScore ?? 0);
      const validScores = scores.filter((s) => s > 0);
      const sum = validScores.reduce((a, b) => a + b, 0);
      const avgNum = validScores.length > 0 ? sum / validScores.length : 0;
      const avg = avgNum.toFixed(2);
      const decision = validScores.length === 0 ? "รอการประเมิน" : evaluateStandardStatus(scores);
      const schoolTarget = ecosystem.targets.find(
        (t) => t.level === levelTab && t.standardNumber === stdNum
      );
      const targetLevel = schoolTarget?.targetLevel ?? 4;
      const targetMet = validScores.length > 0 && avgNum >= targetLevel;

      return {
        ...std,
        indicators: stdIndicators.map((ind) => {
          const detail = evalDetailsMap[ind.code];
          return {
            ...ind,
            score: detail?.selfScore ?? 0,
            strengths: detail?.strengths ?? "",
            weaknesses: detail?.weaknesses ?? "",
            improvementPlan: detail?.improvementPlan ?? "",
            riskAssessment: detail?.riskAssessment ?? "",
            bestPracticeNote: detail?.bestPracticeNote ?? "",
            evidenceCount: evidenceCountMap[ind.code] ?? 0,
          };
        }),
        avg,
        avgNum,
        targetLevel,
        targetPercent: schoolTarget?.targetPercent ?? 80,
        targetMet,
        decision,
        ratedCount: validScores.length,
      };
    });
  }, [standards, indicators, evalDetailsMap, evidenceCountMap, ecosystem.targets, levelTab]);

  // Overall Decision
  const overallStats = useMemo(() => {
    const allInds = standardsSummary.flatMap((s) => s.indicators);
    const allScores = allInds.map((i) => i.score);
    const validScores = allScores.filter((s) => s > 0);
    const sum = validScores.reduce((a, b) => a + b, 0);
    const avg = validScores.length > 0 ? (sum / validScores.length).toFixed(2) : "0.00";
    const allMeetStandard =
      validScores.length === allScores.length && allScores.length > 0 && allScores.every((s) => s >= 3);
    const decision =
      validScores.length === 0
        ? "รอการประเมิน"
        : allMeetStandard
        ? "เป็นไปตามมาตรฐาน"
        : "อยู่ระหว่างการพัฒนา";
    const totalEvidence = allInds.reduce((acc, cur) => acc + cur.evidenceCount, 0);

    return {
      avg,
      decision,
      indicatorCount: allScores.length,
      ratedCount: validScores.length,
      totalEvidence,
    };
  }, [standardsSummary]);

  // Collect real 4-dimension qualitative feedback entered by teachers
  const collectedFeedback = useMemo(() => {
    const allInds = standardsSummary.flatMap((s) => s.indicators);
    return {
      internal_correction: allInds
        .filter((i) => i.weaknesses.trim())
        .map((i) => `[${i.code}] ${i.weaknesses.trim()}`),
      improvement: allInds
        .filter((i) => i.improvementPlan.trim())
        .map((i) => `[${i.code}] ${i.improvementPlan.trim()}`),
      innovation: allInds
        .filter((i) => i.bestPracticeNote.trim() || (i.score >= 4 && i.strengths.trim()))
        .map((i) => `[${i.code}] ${(i.bestPracticeNote || i.strengths).trim()}`),
      risk_r: allInds
        .filter((i) => i.riskAssessment.trim())
        .map((i) => `[${i.code}] ${i.riskAssessment.trim()}`),
    } as Record<string, string[]>;
  }, [standardsSummary]);

  const handlePrint = () => {
    window.print();
  };

  // Export rich SAR summary to Excel-compatible UTF-8 BOM CSV
  const handleExportCSV = () => {
    setDownloading(true);

    try {
      const esc = (val: string) => `"${val.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
      const rows: string[][] = [
        [esc("รายงานสรุปการประเมินตนเองเพื่อรองรับการประกันคุณภาพภายนอก (ONESQA SAR Report)")],
        [esc(`ระดับ: ${levelTab === "early" ? "การศึกษาปฐมวัย (18 ตัวชี้วัด)" : "การศึกษาขั้นพื้นฐาน (16 ตัวชี้วัด)"}`)],
        [esc(`สถานศึกษา: ${schoolName}`), esc(`สังกัด: ${affiliation}`)],
        [esc(`ที่ตั้ง: ${district} ${province}`), esc(`ปีการศึกษา: ${academicYear}`)],
        [
          esc(
            `ผลการตัดสินภาพรวมตามเกณฑ์ สมศ.: ${overallStats.decision} (คะแนนเฉลี่ย ${overallStats.avg} | ประเมินแล้ว ${overallStats.ratedCount}/${overallStats.indicatorCount} ตัวชี้วัด | หลักฐานแนบรวม ${overallStats.totalEvidence} รายการ)`
          ),
        ],
        [],
        [
          "มาตรฐาน",
          "ตัวชี้วัด",
          "ชื่อตัวชี้วัด",
          "ระดับคุณภาพ (1-5)",
          "สถานะเกณฑ์ สมศ.",
          "หลักฐานแนบ (ชิ้น)",
          "จุดเด่น (Strengths)",
          "จุดที่ควรพัฒนา",
          "แผนพัฒนาปรับปรุง",
          "การบริหารความเสี่ยง (Risk-R)",
          "แบบอย่างที่ดี (Best Practice)",
        ],
      ];

      standardsSummary.forEach((std) => {
        std.indicators.forEach((ind) => {
          rows.push([
            esc(std.code),
            esc(ind.code),
            esc(ind.title),
            ind.score > 0 ? String(ind.score) : "รอประเมิน",
            ind.score >= 3 ? "เป็นไปตามมาตรฐาน" : ind.score > 0 ? "อยู่ระหว่างการพัฒนา" : "รอการประเมิน",
            String(ind.evidenceCount),
            esc(ind.strengths || "-"),
            esc(ind.weaknesses || "-"),
            esc(ind.improvementPlan || "-"),
            esc(ind.riskAssessment || "-"),
            esc(ind.bestPracticeNote || "-"),
          ]);
        });
      });

      const csvContent = "\uFEFF" + rows.map((e) => e.join(",")).join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `รายงาน_SAR_สมศ_${levelTab === "early" ? "ปฐมวัย" : "ขั้นพื้นฐาน"}_${schoolName}_${academicYear}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      showToast("ส่งออกไฟล์ CSV ฉบับสมบูรณ์สำหรับ Microsoft Excel เรียบร้อยแล้ว", "success", "ส่งออกข้อมูลสำเร็จ");
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err: unknown) {
      console.error("Export error:", err);
      showToast("เกิดข้อผิดพลาดในการส่งออกไฟล์", "error", "ส่งออกไม่สำเร็จ");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* Action Header & Level Switcher (Hidden when printing A4) */}
      <div
        className="panel no-print print-hide"
        style={{
          background: "linear-gradient(135deg, #183b68 0%, #0d223f 100%)",
          color: "#fff",
          borderRadius: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                color: "#93c5fd",
                fontSize: 13,
                marginBottom: 6,
                background: "rgba(255, 255, 255, 0.08)",
                padding: "4px 10px",
                borderRadius: 20,
              }}
            >
              <Sparkles size={15} />
              <span>เอกสารแบบรายงานผลการประเมินตนเอง (SAR) ตามกรอบ สมศ. ๒๕๖๗ - ๒๕๗๑</span>
            </div>
            <h1 style={{ margin: 0, fontSize: 22, color: "#fff", fontWeight: 700 }}>
              ระบบรายงานการประกันคุณภาพและเตรียมรับการประเมินภายนอก
            </h1>
            <p style={{ margin: "6px 0 0", color: "#cbd5e1", fontSize: 13 }}>
              {schoolName} • {affiliation}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              background: "rgba(255, 255, 255, 0.12)",
              padding: 4,
              borderRadius: 12,
              gap: 4,
            }}
          >
            <button
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "none",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: levelTab === "early" ? "#ffffff" : "transparent",
                color: levelTab === "early" ? "#e11d48" : "#e2e8f0",
                boxShadow: levelTab === "early" ? "0 2px 8px rgba(0,0,0,0.15)" : "none",
              }}
              onClick={() => setLevelTab("early")}
            >
              <GraduationCap size={16} />
              ปฐมวัย (18 ตัวชี้วัด)
            </button>

            <button
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "none",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: levelTab === "basic" ? "#ffffff" : "transparent",
                color: levelTab === "basic" ? "#1e40af" : "#e2e8f0",
                boxShadow: levelTab === "basic" ? "0 2px 8px rgba(0,0,0,0.15)" : "none",
              }}
              onClick={() => setLevelTab("basic")}
            >
              <BookOpen size={16} />
              ขั้นพื้นฐาน (16 ตัวชี้วัด)
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 18,
            paddingTop: 16,
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: "#93c5fd" }}>
              ผลการตัดสินภาพรวมปี {academicYear}:
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 700,
                padding: "4px 12px",
                borderRadius: 14,
                background:
                  overallStats.decision === "เป็นไปตามมาตรฐาน"
                    ? "#22c55e"
                    : overallStats.decision === "อยู่ระหว่างการพัฒนา"
                    ? "#f97316"
                    : "#64748b",
                color: "#ffffff",
              }}
            >
              {overallStats.decision} (เฉลี่ย {overallStats.avg} • ประเมินแล้ว {overallStats.ratedCount}/{overallStats.indicatorCount})
            </span>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              className="primary-button"
              style={{
                background: "#ffffff",
                color: "#1e3a8a",
                border: "1px solid #bfdbfe",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
              onClick={handlePrint}
            >
              <Printer size={16} /> พิมพ์รายงาน A4 / บันทึก PDF
            </button>

            <button
              className="primary-button"
              style={{
                background: "linear-gradient(120deg, #10b981, #059669)",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
              onClick={handleExportCSV}
              disabled={downloading}
            >
              <Download size={16} />
              {downloading ? "กำลังส่งออก..." : downloadSuccess ? "ส่งออกเรียบร้อย" : "ส่งออก Excel (CSV)"}
            </button>
          </div>
        </div>
      </div>

      {/* Official Report Document Container (Printable Area) */}
      <div
        className="panel sar-document-container print-doc-container"
        style={{
          background: "#fff",
          padding: "36px 40px",
          borderRadius: 14,
          border: "1px solid var(--line)",
          boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
        }}
      >
        {/* Document Header */}
        <div style={{ textAlign: "center", borderBottom: "2px solid #183b68", paddingBottom: 20, marginBottom: 24 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #183b68, #2563eb)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontWeight: 700,
                fontSize: 24,
                boxShadow: "0 4px 10px rgba(0,0,0,0.15)",
              }}
            >
              ท.๑
            </div>
          </div>
          <h1 style={{ fontSize: 20, margin: "0 0 6px", color: "#183b68", fontWeight: 700 }}>
            รายงานผลการประเมินตนเองของสถานศึกษา (Self-Assessment Report : SAR)
          </h1>
          <h2 style={{ fontSize: 15, margin: "0 0 6px", color: "#334155", fontWeight: 600 }}>
            ตามกฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ เชื่อมโยงกรอบการประเมินคุณภาพภายนอก สมศ. (พ.ศ. ๒๕๖๗ – ๒๕๗๑)
          </h2>
          <div style={{ fontSize: 13.5, color: "#64748b", display: "flex", justifyContent: "center", gap: 16, flexWrap: "wrap", marginTop: 8 }}>
            <span><strong>ระดับ:</strong> {levelTab === "early" ? "การศึกษาปฐมวัย" : "ระดับการศึกษาขั้นพื้นฐาน"}</span>
            <span><strong>สถานศึกษา:</strong> {schoolName}</span>
            <span><strong>ปีการศึกษา:</strong> {academicYear}</span>
            <span><strong>ต้นสังกัด:</strong> {ecosystem.policyMetrics.parentAgencyName || affiliation}</span>
          </div>
        </div>

        {/* Section 1: Executive Summary & Education Policy / National Achievement */}
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 15, color: "#183b68", borderLeft: "4px solid #2563eb", paddingLeft: 10, margin: "0 0 14px" }}>
            ส่วนที่ ๑: บทสรุปผู้บริหาร การขับเคลื่อนนโยบายการศึกษา และผลสัมฤทธิ์ผู้เรียน
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
              marginBottom: 14,
            }}
          >
            <div style={{ padding: 14, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: 12, color: "#64748b", display: "block" }}>ผลการตัดสินคุณภาพสถานศึกษา</span>
              <div
                style={{
                  fontSize: 19,
                  fontWeight: 700,
                  color:
                    overallStats.decision === "เป็นไปตามมาตรฐาน"
                      ? "#16a34a"
                      : overallStats.decision === "อยู่ระหว่างการพัฒนา"
                      ? "#ea580c"
                      : "#64748b",
                  marginTop: 4,
                }}
              >
                {overallStats.decision}
              </div>
              <span style={{ fontSize: 11, color: "#64748b", display: "block", marginTop: 4 }}>
                เชื่อมโยง IQA กฎกระทรวงฯ ๒๕๖๑ สู่ EQA สมศ.
              </span>
            </div>

            <div style={{ padding: 14, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: 12, color: "#64748b", display: "block" }}>คะแนนเฉลี่ยภาพรวม (เต็ม 5.00)</span>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#1e40af", marginTop: 4 }}>
                {overallStats.avg} <span style={{ fontSize: 13, fontWeight: 500, color: "#64748b" }}>/ 5.00</span>
              </div>
              <span style={{ fontSize: 11, color: "#64748b", display: "block", marginTop: 4 }}>
                ประเมินแล้ว {overallStats.ratedCount}/{overallStats.indicatorCount} ตัวชี้วัด
              </span>
            </div>

            <div style={{ padding: 14, borderRadius: 10, background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <span style={{ fontSize: 12, color: "#64748b", display: "block" }}>ร่องรอยหลักฐานเชิงประจักษ์</span>
              <div style={{ fontSize: 19, fontWeight: 700, color: "#059669", marginTop: 4, display: "flex", alignItems: "center", gap: 6 }}>
                <FileCheck2 size={18} /> {overallStats.totalEvidence} รายการ
              </div>
              <span style={{ fontSize: 11, color: "#64748b", display: "block", marginTop: 4 }}>
                จัดเก็บครั้งเดียวตามสภาพจริง (ลดภาระเอกสารครู)
              </span>
            </div>
          </div>

          {/* Policy & National Achievement Table */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "#f1f5f9", color: "#1e293b" }}>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>พัฒนาการปฐมวัย DSPM</th>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>ผลทดสอบ RT ป.1</th>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>ผลทดสอบ NT ป.3</th>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>O-NET ป.6 / ม.3</th>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>ครู Active Learning / PLC</th>
                <th style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>ดูแลช่วยเหลือ/ความปลอดภัย</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.dspmPassPercent}%
                </td>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.rtAvgScore}%
                </td>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.ntAvgScore}%
                </td>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.onetP6AvgScore}% / {ecosystem.policyMetrics.onetM3AvgScore}%
                </td>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.activeLearningTeacherPercent}% ({ecosystem.policyMetrics.plcHoursPerYear} ชม.)
                </td>
                <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                  {ecosystem.policyMetrics.studentCareCoveragePercent}% / {ecosystem.policyMetrics.schoolSafetyScorePercent}%
                </td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: 8, fontSize: 11.5, color: "#334155", lineHeight: 1.55 }}>
            <strong>การขับเคลื่อนนโยบายการศึกษาและท้องถิ่น:</strong> {ecosystem.policyMetrics.localIdentityHighlight} •{" "}
            {ecosystem.policyMetrics.paperworkReductionNote}
          </div>
        </div>

        {/* Section 2: Standard-by-Standard Assessment Summary Table */}
        <div style={{ marginBottom: 32 }}>
          <h3 style={{ fontSize: 15, color: "#183b68", borderLeft: "4px solid #2563eb", paddingLeft: 10, margin: "0 0 14px" }}>
            ส่วนที่ ๒: ตารางสรุปผลการประเมินรายมาตรฐานและตัวชี้วัด
          </h3>

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#f1f5f9", color: "#1e293b", textAlign: "left" }}>
                <th style={{ padding: "10px 12px", border: "1px solid #cbd5e1", width: 80 }}>ตัวชี้วัด</th>
                <th style={{ padding: "10px 12px", border: "1px solid #cbd5e1" }}>ประเด็นการพิจารณาและสรุปผลตามสภาพจริง</th>
                <th style={{ padding: "10px 12px", border: "1px solid #cbd5e1", width: 85, textAlign: "center" }}>หลักฐาน</th>
                <th style={{ padding: "10px 12px", border: "1px solid #cbd5e1", width: 95, textAlign: "center" }}>ระดับ (1-5)</th>
                <th style={{ padding: "10px 12px", border: "1px solid #cbd5e1", width: 130, textAlign: "center" }}>ผลการตัดสิน</th>
              </tr>
            </thead>
            <tbody>
              {standardsSummary.map((std) => (
                <Fragment key={std.id}>
                  <tr style={{ background: "#f8fafc" }}>
                    <td colSpan={3} style={{ padding: "10px 12px", border: "1px solid #cbd5e1", fontWeight: 700, color: "#1e40af" }}>
                      {std.code}: {std.title} ({std.indicatorCount} ตัวชี้วัด) •{" "}
                      <span style={{ fontSize: 11.5, color: "#0f766e" }}>
                        ค่าเป้าหมายสถานศึกษา: ระดับ {std.targetLevel} ({std.targetPercent}%)
                        {std.ratedCount > 0 ? (std.targetMet ? " [บรรลุเป้าหมาย]" : " [ต่ำกว่าเป้าหมาย]") : ""}
                      </span>
                    </td>
                    <td style={{ padding: "10px 12px", border: "1px solid #cbd5e1", fontWeight: 700, textAlign: "center", color: "#1e40af" }}>
                      {std.avg !== "0.00" ? `เฉลี่ย ${std.avg}` : "รอประเมิน"}
                    </td>
                    <td style={{ padding: "10px 12px", border: "1px solid #cbd5e1", fontWeight: 700, textAlign: "center" }}>
                      <span
                        style={{
                          fontSize: 11,
                          padding: "2px 8px",
                          borderRadius: 6,
                          background:
                            std.decision === "เป็นไปตามมาตรฐาน"
                              ? "#dcfce7"
                              : std.decision === "อยู่ระหว่างการพัฒนา"
                              ? "#ffedd5"
                              : "#f1f5f9",
                          color:
                            std.decision === "เป็นไปตามมาตรฐาน"
                              ? "#166534"
                              : std.decision === "อยู่ระหว่างการพัฒนา"
                              ? "#c2410c"
                              : "#64748b",
                        }}
                      >
                        {std.decision}
                      </span>
                    </td>
                  </tr>

                  {std.indicators.map((ind) => (
                    <tr key={ind.code}>
                      <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600, color: "#334155", textAlign: "center" }}>
                        {ind.code}
                      </td>
                      <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155" }}>
                        <strong>{ind.title}</strong>
                        <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{ind.description}</div>
                        {(ind.strengths || ind.weaknesses || ind.improvementPlan || ind.bestPracticeNote) && (
                          <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px dashed #e2e8f0", fontSize: 11, display: "grid", gap: 3 }}>
                            {ind.strengths && (
                              <div style={{ color: "#166534" }}>
                                <strong>จุดเด่น:</strong> {ind.strengths}
                              </div>
                            )}
                            {ind.weaknesses && (
                              <div style={{ color: "#991b1b" }}>
                                <strong>จุดที่ควรพัฒนา:</strong> {ind.weaknesses}
                              </div>
                            )}
                            {ind.improvementPlan && (
                              <div style={{ color: "#1e40af" }}>
                                <strong>แผนพัฒนา:</strong> {ind.improvementPlan}
                              </div>
                            )}
                            {ind.bestPracticeNote && (
                              <div style={{ color: "#047857" }}>
                                <strong>Best Practice:</strong> {ind.bestPracticeNote}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "center", fontSize: 12 }}>
                        {ind.evidenceCount > 0 ? `${ind.evidenceCount} ชิ้น` : "-"}
                      </td>
                      <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>
                        {ind.score > 0 ? ind.score : "-"}
                      </td>
                      <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: 11,
                            padding: "2px 6px",
                            borderRadius: 4,
                            background:
                              ind.score >= 3
                                ? "#f0fdf4"
                                : ind.score > 0
                                ? "#fff7ed"
                                : "#f1f5f9",
                            color:
                              ind.score >= 3
                                ? "#15803d"
                                : ind.score > 0
                                ? "#c2410c"
                                : "#64748b",
                          }}
                        >
                          {ind.score >= 3
                            ? "ผ่านเกณฑ์"
                            : ind.score > 0
                            ? "ควรปรับปรุง"
                            : "รอการประเมิน"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 3: Annual PDCA Projects & Internal Supervision Summary (กฎกระทรวงฯ ข้อ 3(2)-(5)) */}
        {ecosystem.projects.length > 0 && (
          <div style={{ marginBottom: 32 }}>
            <h3 style={{ fontSize: 15, color: "#183b68", borderLeft: "4px solid #2563eb", paddingLeft: 10, margin: "0 0 14px" }}>
              ส่วนที่ ๓: สรุปผลการดำเนินงานตามแผนพัฒนาคุณภาพ (PDCA) และการนิเทศติดตามตรวจสอบภายใน
            </h3>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: "#f1f5f9", color: "#1e293b", textAlign: "left" }}>
                  <th style={{ padding: "8px 10px", border: "1px solid #cbd5e1" }}>โครงการ / กิจกรรมตามแผนปฏิบัติการ</th>
                  <th style={{ padding: "8px 10px", border: "1px solid #cbd5e1", width: 115 }}>มาตรฐาน</th>
                  <th style={{ padding: "8px 10px", border: "1px solid #cbd5e1", width: 95, textAlign: "center" }}>ขั้นตอน PDCA</th>
                  <th style={{ padding: "8px 10px", border: "1px solid #cbd5e1", width: 110, textAlign: "center" }}>การนิเทศภายใน</th>
                  <th style={{ padding: "8px 10px", border: "1px solid #cbd5e1" }}>สรุปผลลัพธ์ / KPI</th>
                </tr>
              </thead>
              <tbody>
                {ecosystem.projects.map((p) => (
                  <tr key={p.id}>
                    <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1" }}>
                      <strong>{p.title}</strong>
                      <div style={{ fontSize: 11, color: "#64748b" }}>ผู้รับผิดชอบ: {p.department}</div>
                    </td>
                    <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", fontWeight: 600 }}>{p.standardRef}</td>
                    <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center", fontWeight: 700 }}>{p.pdcaStage}</td>
                    <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", textAlign: "center" }}>
                      {p.internalSupervisionDone ? "นิเทศแล้ว" : "รอนิเทศ"}
                    </td>
                    <td style={{ padding: "7px 10px", border: "1px solid #cbd5e1", fontSize: 11.5 }}>{p.outcomeSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Section 4: Four-Dimensional Feedback */}
        <div style={{ marginBottom: 32 }}>
          <h3 style={{ fontSize: 15, color: "#183b68", borderLeft: "4px solid #2563eb", paddingLeft: 10, margin: "0 0 14px" }}>
            ส่วนที่ ๔: สรุปข้อค้นพบและแผนพัฒนา ๔ มิติ (Continuous Improvement & ONESQA Linkage)
          </h3>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
            {FEEDBACK_CATEGORIES.map((cat) => {
              const items = collectedFeedback[cat.id] ?? [];
              return (
                <div
                  key={cat.id}
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    border: "1px solid #e2e8f0",
                    background: "#ffffff",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: cat.badgeColor,
                      }}
                    />
                    <strong style={{ fontSize: 13, color: cat.badgeColor }}>{cat.title}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: "#475569", lineHeight: 1.5 }}>
                    {cat.desc}
                  </p>
                  <div
                    style={{
                      marginTop: 10,
                      padding: 8,
                      background: "#f8fafc",
                      borderRadius: 6,
                      fontSize: 11,
                      color: items.length > 0 ? "#1e293b" : "#64748b",
                      border: "1px dashed #cbd5e1",
                    }}
                  >
                    {items.length > 0 ? (
                      <ul style={{ margin: 0, paddingLeft: 16, display: "grid", gap: 4 }}>
                        {items.slice(0, 4).map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                        {items.length > 4 && <li>และอีก {items.length - 4} รายการ...</li>}
                      </ul>
                    ) : (
                      "ยังไม่มีข้อสังเกตที่บันทึกไว้ในมิตินี้สำหรับปีการศึกษาปัจจุบัน"
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 5: Statutory Board Approval, Parent Agency Submission & Public Disclosure */}
        <div
          style={{
            marginTop: 28,
            padding: "14px 18px",
            background: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderRadius: 10,
            fontSize: 12,
            color: "#334155",
            lineHeight: 1.65,
          }}
        >
          <strong style={{ color: "#183b68", display: "block", marginBottom: 4 }}>
            ส่วนที่ ๕: บันทึกความเห็นชอบและการนำส่งรายงานตามกฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ (ข้อ ๓ วรรคสอง และข้อ ๔)
          </strong>
          <div>
            • <strong>หน่วยงานต้นสังกัดที่จัดส่งรายงาน SAR:</strong>{" "}
            {ecosystem.policyMetrics.parentAgencyName || affiliation}
            {ecosystem.policyMetrics.parentAgencyDocNo
              ? ` (เลขที่หนังสือนำส่ง: ${ecosystem.policyMetrics.parentAgencyDocNo}${
                  ecosystem.policyMetrics.parentAgencySentDate
                    ? ` ลงวันที่ ${ecosystem.policyMetrics.parentAgencySentDate}`
                    : ""
                })`
              : " (รอระบุเลขที่หนังสือนำส่ง)"}
          </div>
          <div>
            • <strong>การให้ความเห็นชอบของคณะกรรมการสถานศึกษาขั้นพื้นฐาน:</strong>{" "}
            {ecosystem.policyMetrics.boardApprovalDate
              ? `ให้ความเห็นชอบเมื่อวันที่ ${ecosystem.policyMetrics.boardApprovalDate}`
              : "เสนอคณะกรรมการสถานศึกษาขั้นพื้นฐานพิจารณาให้ความเห็นชอบประจำปีการศึกษา"}
          </div>
          <div>
            • <strong>การเปิดเผยรายงานต่อสาธารณชนและผู้มีส่วนเกี่ยวข้อง:</strong>{" "}
            {ecosystem.policyMetrics.publicDisclosureChannel}
          </div>
        </div>

        {/* Sign-off & Verification (3 Statutory Signatories) */}
        <div
          style={{
            marginTop: 36,
            paddingTop: 20,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 28,
            textAlign: "center",
          }}
        >
          <div>
            <div style={{ height: 54 }} />
            <div style={{ borderBottom: "1px dotted #94a3b8", width: "80%", margin: "0 auto 8px" }} />
            <span style={{ fontSize: 12.5, color: "#334155", display: "block" }}>
              (......................................................)
            </span>
            <span style={{ fontSize: 11.5, color: "#64748b", display: "block", marginTop: 2 }}>
              หัวหน้างานประกันคุณภาพการศึกษา
            </span>
          </div>

          <div>
            <div style={{ height: 54 }} />
            <div style={{ borderBottom: "1px dotted #94a3b8", width: "80%", margin: "0 auto 8px" }} />
            <span style={{ fontSize: 12.5, color: "#334155", display: "block" }}>
              (......................................................)
            </span>
            <span style={{ fontSize: 11.5, color: "#64748b", display: "block", marginTop: 2 }}>
              ผู้อำนวยการสถานศึกษา {schoolName}
            </span>
          </div>

          <div>
            <div style={{ height: 54 }} />
            <div style={{ borderBottom: "1px dotted #94a3b8", width: "80%", margin: "0 auto 8px" }} />
            <span style={{ fontSize: 12.5, color: "#334155", display: "block" }}>
              ({ecosystem.policyMetrics.boardChairmanName || "......................................................"})
            </span>
            <span style={{ fontSize: 11.5, color: "#64748b", display: "block", marginTop: 2 }}>
              ประธานคณะกรรมการสถานศึกษาขั้นพื้นฐาน
              <br />
              (ผู้ให้ความเห็นชอบรายงานผลการประเมินตนเอง)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
