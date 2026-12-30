"use client";

import { useMemo } from "react";
import { Workflow, CheckCircle2, Clock3, CircleDashed, ChevronRight, ShieldCheck } from "lucide-react";
import { STATUTORY_ECOSYSTEM_STEPS, loadEcosystemBundle } from "@/lib/qa-ecosystem";

interface EcosystemProgressWidgetProps {
  academicYear: string;
  refreshTick?: number;
  onOpenEcosystem: () => void;
}

export function EcosystemProgressWidget({
  academicYear,
  refreshTick = 0,
  onOpenEcosystem,
}: EcosystemProgressWidgetProps) {
  const { stepsData, completedCount, percent } = useMemo(() => {
    void refreshTick;
    const bundle = loadEcosystemBundle(academicYear);
    let done = 0;
    let partial = 0;
    const list = STATUTORY_ECOSYSTEM_STEPS.map((def) => {
      const st = bundle.steps[def.id]?.status || "not_started";
      if (st === "completed") done += 1;
      else if (st === "in_progress") partial += 1;
      return {
        ...def,
        status: st,
      };
    });
    const pct = Math.round(((done + partial * 0.5) / STATUTORY_ECOSYSTEM_STEPS.length) * 100);
    return { stepsData: list, completedCount: done, percent: pct };
  }, [academicYear, refreshTick]);

  return (
    <section
      className="panel"
      style={{
        marginTop: 14,
        padding: "14px 18px",
        borderRadius: 10,
        background: "linear-gradient(110deg, #f8fbff 0%, #f0fdf9 100%)",
        border: "1px solid #cce3f8",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 9,
              background: "#183b68",
              color: "#ffffff",
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
            }}
          >
            <Workflow size={18} />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <strong style={{ fontSize: 13.5, color: "#0f2e54" }}>
                ระบบนิเวศการประกันคุณภาพ ๗ ขั้นตอน (กฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑)
              </strong>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: 10,
                  background: "#dcfce7",
                  color: "#166534",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <ShieldCheck size={12} /> IQA → ต้นสังกัด → EQA สมศ. ({percent}%)
              </span>
            </div>
            <span style={{ fontSize: 11.5, color: "#547196" }}>
              ปีการศึกษา {academicYear}: ดำเนินการเสร็จสมบูรณ์แล้ว {completedCount} จาก 7 องค์ประกอบตามกฎหมาย • บูรณาการนโยบาย “เรียนดี มีความสุข” & ลดภาระครู
            </span>
          </div>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={onOpenEcosystem}
          style={{ fontSize: 11.5, padding: "7px 12px" }}
        >
          บริหารวงจร QA ค่าเป้าหมาย & นโยบาย <ChevronRight size={14} />
        </button>
      </div>

      {/* 7-Step Horizontal Stepper Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: 8,
        }}
      >
        {stepsData.map((s) => {
          const isDone = s.status === "completed";
          const isDoing = s.status === "in_progress";
          return (
            <button
              key={s.id}
              type="button"
              onClick={onOpenEcosystem}
              style={{
                textAlign: "left",
                padding: "9px 10px",
                borderRadius: 8,
                border: isDone
                  ? "1px solid #86efac"
                  : isDoing
                  ? "1px solid #fde68a"
                  : "1px solid #e2e8f0",
                background: isDone ? "#f0fdf4" : isDoing ? "#fffbeb" : "#ffffff",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: isDone ? "#15803d" : isDoing ? "#b45309" : "#64748b",
                  }}
                >
                  ขั้นที่ {s.stepNumber} ({s.pdcaPhase})
                </span>
                {isDone ? (
                  <CheckCircle2 size={14} color="#16a34a" />
                ) : isDoing ? (
                  <Clock3 size={14} color="#d97706" />
                ) : (
                  <CircleDashed size={14} color="#94a3b8" />
                )}
              </div>
              <strong
                style={{
                  fontSize: 11.5,
                  color: "#1e293b",
                  lineHeight: 1.35,
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {s.title}
              </strong>
            </button>
          );
        })}
      </div>
    </section>
  );
}
