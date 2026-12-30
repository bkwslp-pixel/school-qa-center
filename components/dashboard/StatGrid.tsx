"use client";

import React from "react";
import { Target, FileCheck2, Clock3, TriangleAlert } from "lucide-react";

interface StatGridProps {
  indicatorCount: number;
  evidenceCount: number;
  pendingCount?: number;
  taskCount: number;
  overdueTaskCount?: number;
}

export function StatGrid({
  indicatorCount,
  evidenceCount,
  pendingCount = 0,
  taskCount,
  overdueTaskCount = 0,
}: StatGridProps) {
  const expectedEvidence = Math.max(1, indicatorCount * 2);
  const evidencePercent = Math.min(100, Math.round((evidenceCount / expectedEvidence) * 100));
  const evaluatedCount = Math.max(0, indicatorCount - pendingCount);
  const evaluatedPercent = indicatorCount > 0 ? Math.min(100, Math.round((evaluatedCount / indicatorCount) * 100)) : 0;
  const taskPercent = taskCount > 0 ? Math.min(100, Math.round((taskCount / (taskCount + 5)) * 100)) : 0;

  return (
    <section className="stat-grid">
      <StatCard
        icon={<Target />}
        tone="blue"
        label="ตัวชี้วัดตามระดับที่เลือก"
        value={indicatorCount}
        note={`ประเมินแล้ว ${evaluatedCount}/${indicatorCount} ตัวชี้วัด (${evaluatedPercent}%)`}
        progress={indicatorCount > 0 ? Math.max(12, evaluatedPercent) : 0}
      />
      <StatCard
        icon={<FileCheck2 />}
        tone="green"
        label="คลังหลักฐานที่แนบแล้ว"
        value={evidenceCount}
        note={evidenceCount > 0 ? `ความสมบูรณ์ร่องรอย ${evidencePercent}% (เป้า ≥ 2 ชิ้น/ตัวชี้วัด)` : "เริ่มต้นอัปโหลดหลักฐาน"}
        progress={evidencePercent}
      />
      <StatCard
        icon={<Clock3 />}
        tone="orange"
        label="รอประเมิน / รอตรวจสอบ"
        value={pendingCount}
        note={pendingCount > 0 ? `คงเหลือ ${pendingCount} ตัวชี้วัดที่รอประเมินรอบนี้` : "ประเมินครบทุกตัวชี้วัดแล้ว"}
        progress={indicatorCount > 0 ? Math.round((pendingCount / indicatorCount) * 100) : 0}
      />
      <StatCard
        icon={<TriangleAlert />}
        tone="red"
        label="งานติดตามคงค้าง"
        value={taskCount}
        note={
          overdueTaskCount > 0
            ? `เลยกำหนดส่ง ${overdueTaskCount} งาน (จากคงค้าง ${taskCount} งาน)`
            : taskCount > 0
            ? `${taskCount} ภารกิจกำลังดำเนินการ`
            : "ไม่มีงานคงค้างในระบบ"
        }
        progress={taskPercent}
      />
    </section>
  );
}

function StatCard({
  icon,
  tone,
  label,
  value,
  note,
  progress,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: number;
  note: string;
  progress: number;
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
        <div className="stat-track">
          <i className={tone} style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      </div>
    </div>
  );
}
