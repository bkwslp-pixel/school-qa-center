"use client";

import { useState, useEffect } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface AnalyticsGridProps {
  totalIndicators: number;
  assessmentScope?: string;
  readinessByLevel?: {
    earlyPercent: number;
    basicPercent: number;
  };
  evaluationsSummary?: {
    excellent?: number;
    good?: number;
    medium?: number;
    fair?: number;
    needsWork?: number;
    unrated?: number;
  };
}

const defaultPieDataInternal = [
  { name: "ระดับยอดเยี่ยม", value: 6, color: "#10b981" },
  { name: "ระดับดีเลิศ", value: 5, color: "#2563eb" },
  { name: "ระดับดี", value: 3, color: "#d97706" },
  { name: "ระดับปานกลาง", value: 1, color: "#ea580c" },
  { name: "ระดับกำลังพัฒนา", value: 0, color: "#dc2626" },
];

const defaultPieDataExternal = [
  { name: "ระดับยอดเยี่ยม", value: 5, color: "#10b981" },
  { name: "ระดับดีเลิศ", value: 6, color: "#2563eb" },
  { name: "ระดับดี", value: 3, color: "#d97706" },
  { name: "ระดับปานกลาง", value: 1, color: "#ea580c" },
  { name: "ระดับกำลังพัฒนา", value: 0, color: "#dc2626" },
];

const trendData = [
  { year: "2565", internal: 4.1, external: 3.8 },
  { year: "2566", internal: 4.3, external: 4.0 },
  { year: "2567", internal: 4.5, external: 4.3 },
];

export function AnalyticsGrid({
  totalIndicators,
  assessmentScope,
  readinessByLevel,
  evaluationsSummary,
}: AnalyticsGridProps) {
  const [scopeTab, setScopeTab] = useState<"internal" | "external">("internal");

  useEffect(() => {
    if (assessmentScope === "ภายนอก") {
      setScopeTab("external");
    } else if (assessmentScope === "ภายใน") {
      setScopeTab("internal");
    }
  }, [assessmentScope]);

  const hasLiveSummary =
    evaluationsSummary &&
    ((evaluationsSummary.excellent ?? 0) +
      (evaluationsSummary.good ?? 0) +
      (evaluationsSummary.medium ?? 0) +
      (evaluationsSummary.fair ?? 0) +
      (evaluationsSummary.needsWork ?? 0) >
      0);

  // Dynamic Pie Data if provided from live evaluations
  const activePieData =
    hasLiveSummary && scopeTab === "internal"
      ? [
          { name: "ระดับยอดเยี่ยม (5)", value: evaluationsSummary.excellent ?? 0, color: "#10b981" },
          { name: "ระดับดีเลิศ (4)", value: evaluationsSummary.good ?? 0, color: "#2563eb" },
          { name: "ระดับได้มาตรฐาน (3)", value: evaluationsSummary.medium ?? 0, color: "#d97706" },
          { name: "ระดับกำลังพัฒนา (2)", value: evaluationsSummary.fair ?? 0, color: "#ea580c" },
          { name: "ระดับเริ่มต้น (1)", value: evaluationsSummary.needsWork ?? 0, color: "#dc2626" },
        ]
      : scopeTab === "internal"
      ? defaultPieDataInternal
      : defaultPieDataExternal;

  const currentTotal = activePieData.reduce((acc, curr) => acc + curr.value, 0) || totalIndicators;

  return (
    <section className="analytics-grid">
      {/* Panel 1: Donut Chart */}
      <div className="panel">
        <div className="panel-title">
          <div>
            <h2>ผลการประเมินตามมาตรฐาน</h2>
            <span>ภาพรวมการจำแนกตามระดับคุณภาพ (IQA & EQA)</span>
          </div>
        </div>

        <div className="tabs">
          <button
            className={scopeTab === "internal" ? "selected" : ""}
            onClick={() => setScopeTab("internal")}
          >
            ประเมินภายใน (IQA)
          </button>
          <button
            className={scopeTab === "external" ? "selected" : ""}
            onClick={() => setScopeTab("external")}
          >
            ประเมินภายนอก (สมศ.)
          </button>
        </div>

        <div className="donut-wrap">
          <div className="donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activePieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {activePieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: unknown) => [
                    `${val} ตัวชี้วัด (${currentTotal > 0 ? ((Number(val) / currentTotal) * 100).toFixed(1) : "0.0"}%)`,
                    "จำนวน",
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{currentTotal}</strong>
              <span>ตัวชี้วัด</span>
            </div>
          </div>

          <div className="legend-list">
            {activePieData.map((item) => (
              <div key={item.name}>
                <span className="legend-dot" style={{ background: item.color }} />
                <span>{item.name}</span>
                <b>
                  {item.value} ({currentTotal > 0 ? ((item.value / currentTotal) * 100).toFixed(1) : "0.0"}%)
                </b>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Panel 2: Bar Chart Trends */}
      <div className="panel">
        <div className="panel-title">
          <div>
            <h2>แนวโน้มผลการประเมิน</h2>
            <span>คะแนนเฉลี่ยย้อนหลัง 3 ปีการศึกษา (คะแนนเต็ม 5.00)</span>
          </div>
        </div>

        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={trendData}
              margin={{ top: 12, right: 10, left: -16, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eaf0f8" />
              <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: "#6a82a4", fontSize: 11 }} />
              <YAxis domain={[0, 5]} axisLine={false} tickLine={false} tick={{ fill: "#6a82a4", fontSize: 11 }} />
              <Tooltip
                formatter={(val: unknown) => [`${Number(val).toFixed(2)} คะแนน`, "ผลประเมิน"]}
                contentStyle={{ borderRadius: 8, borderColor: "#d5e2f3", fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
              <Bar dataKey="internal" name="ภายใน (IQA)" fill="#2474f3" radius={[4, 4, 0, 0]} barSize={28} />
              <Bar dataKey="external" name="ภายนอก (สมศ.)" fill="#1fc59b" radius={[4, 4, 0, 0]} barSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Panel 3: Level Progress */}
      <div className="panel level-summary">
        <div className="panel-title">
          <div>
            <h2>สรุปตามระดับการศึกษา</h2>
            <span>ความพร้อมข้อมูลหลักฐานและการประเมิน โรงเรียนเทศบาล ๑ บ้านกลาง</span>
          </div>
        </div>

        {[
          {
            name: "ระดับปฐมวัย (18 ตัวชี้วัด สมศ.)",
            value: readinessByLevel ? readinessByLevel.earlyPercent : 0,
            color: "#e94ca5",
          },
          {
            name: "ระดับประถมศึกษา (16 ตัวชี้วัด สมศ.)",
            value: readinessByLevel ? readinessByLevel.basicPercent : 0,
            color: "#2578f5",
          },
          {
            name: "ระดับมัธยมศึกษา (16 ตัวชี้วัด สมศ.)",
            value: readinessByLevel ? readinessByLevel.basicPercent : 0,
            color: "#16ad72",
          },
        ].map((item) => (
          <div className="level-progress" key={item.name}>
            <div>
              <span>{item.name}</span>
              <b>{item.value}%</b>
            </div>
            <div className="progress-track">
              <i style={{ width: `${item.value}%`, background: item.color }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
