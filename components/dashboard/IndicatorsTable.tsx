"use client";

import { useState } from "react";
import { FileText, ChevronRight, TriangleAlert, FolderPlus, Award } from "lucide-react";
import type { Indicator, LoadState } from "@/types/database";

interface IndicatorsTableProps {
  indicators: Indicator[];
  selectedLevel?: string;
  loadState: LoadState;
  hasUser: boolean;
  onViewAll: () => void;
  onQuickAttachEvidence?: (indicatorCode: string, isEarly: boolean) => void;
  onQuickEvaluate?: (indicatorCode: string, isEarly: boolean) => void;
  query: string;
}

export function IndicatorsTable({
  indicators,
  selectedLevel = "ทุกระดับ",
  loadState,
  hasUser,
  onViewAll,
  onQuickAttachEvidence,
  onQuickEvaluate,
  query,
}: IndicatorsTableProps) {
  const [selectedStandard, setSelectedStandard] = useState("s1");

  const isEarlyMode = selectedLevel === "ปฐมวัย";

  const standardsList = isEarlyMode
    ? [
        { id: "s1", name: "มาตรฐานที่ ๑ ผลลัพธ์คุณภาพของเด็กปฐมวัย" },
        { id: "s2", name: "มาตรฐานที่ ๒ การบริหารจัดการสถานพัฒนาเด็กปฐมวัย" },
        { id: "s3", name: "มาตรฐานที่ ๓ การจัดประสบการณ์การเรียนรู้ปฐมวัย" },
      ]
    : [
        { id: "s1", name: "มาตรฐานที่ ๑ ผลลัพธ์ของการเรียนรู้" },
        { id: "s2", name: "มาตรฐานที่ ๒ การพัฒนาคุณภาพการบริหารจัดการสถานศึกษา" },
        { id: "s3", name: "มาตรฐานที่ ๓ การพัฒนาคุณภาพการจัดการเรียนรู้" },
      ];

  const filtered = indicators.filter((item) => {
    const q = (query ?? "").trim().toLowerCase();
    const matchesSearch =
      !q || `${item.code ?? ""} ${item.title_th ?? ""}`.toLowerCase().includes(q);
    const stdKey =
      item.standard_id === "s1" || item.code.startsWith("1.") || item.code.startsWith("ปฐมวัย-1.")
        ? "s1"
        : item.standard_id === "s2" || item.code.startsWith("2.") || item.code.startsWith("ปฐมวัย-2.")
        ? "s2"
        : "s3";
    const matchesStandard = stdKey === selectedStandard;
    return matchesSearch && (q ? true : matchesStandard);
  });

  return (
    <section className="panel table-panel">
      <div className="panel-title">
        <div>
          <h2>
            {isEarlyMode
              ? "มาตรฐานและตัวชี้วัดการศึกษาปฐมวัย (18 ตัวชี้วัด)"
              : selectedLevel === "ทุกระดับ"
              ? "มาตรฐานและตัวชี้วัดประกันคุณภาพสถานศึกษา (ปฐมวัย & ขั้นพื้นฐาน)"
              : `มาตรฐานและตัวชี้วัดระดับ${selectedLevel} (16 ตัวชี้วัด)`}
          </h2>
          <span>ติดตามสถานะผลประเมินตามสภาพจริง ร่องรอยหลักฐาน และดำเนินการด่วนรายตัวชี้วัด</span>
        </div>
      </div>

      <div className="table-head">
        <div className="table-tabs">
          {standardsList.map((std) => (
            <button
              key={std.id}
              className={selectedStandard === std.id ? "selected" : ""}
              onClick={() => setSelectedStandard(std.id)}
            >
              {std.name}
            </button>
          ))}
        </div>

        <span className={`data-state ${loadState}`}>
          <i />
          {loadState === "mock"
            ? "โหมดข้อมูลออฟไลน์"
            : loadState === "loading"
            ? "กำลังซิงค์ข้อมูล..."
            : loadState === "error"
            ? "ข้อผิดพลาดสิทธิ์ RLS"
            : hasUser
            ? "เชื่อมต่อฐานข้อมูลเรียบร้อย"
            : "โหมดผู้เยี่ยมชม (รอเข้าสู่ระบบ)"}
        </span>
      </div>

      {loadState === "error" && (
        <div className="inline-alert">
          <TriangleAlert size={16} /> ดึงข้อมูลไม่สำเร็จ
          กรุณาตรวจสอบว่าบัญชีผู้ใช้ได้รับการผูกบทบาท (User Role) ในโรงเรียนและผ่านเงื่อนไข RLS
        </div>
      )}

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>ตัวชี้วัด</th>
              <th>ระดับคุณภาพ</th>
              <th>หลักฐานแนบ</th>
              <th>ผู้รับผิดชอบ</th>
              <th>สถานะ</th>
              <th style={{ textAlign: "center" }}>ดำเนินการด่วน</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item, idx) => {
              const quality = item.quality_level || "รอการประเมิน";
              const evidenceCount = item.evidence_count ?? 0;
              const status = item.status ?? "not_started";
              const assignee = item.responsible_person || "คณะกรรมการประกันคุณภาพสถานศึกษา";
              const isItemEarly = item.education_level === "early_childhood";
              const cleanCode = item.code.replace(/^ปฐมวัย-/, "");

              const qualityTone =
                quality.includes("ยอดเยี่ยม") || quality.includes("ดีเยี่ยม") || quality.includes("ระดับ 5")
                  ? "good"
                  : quality.includes("ดีเลิศ") || quality.includes("ได้มาตรฐาน") || quality.includes("ดี") || quality.includes("ระดับ 4") || quality.includes("ระดับ 3")
                  ? "neutral"
                  : quality.includes("กำลังพัฒนา") || quality.includes("ปานกลาง") || quality.includes("ระดับ 2")
                  ? "warn"
                  : "bad";

              return (
                <tr key={item.id}>
                  <td>{idx + 1}</td>
                  <td>
                    {selectedLevel === "ทุกระดับ" && (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "1px 6px",
                          borderRadius: 4,
                          marginRight: 6,
                          background: isItemEarly ? "#ffe4e6" : "#dbeafe",
                          color: isItemEarly ? "#be123c" : "#1d4ed8",
                        }}
                      >
                        {isItemEarly ? "ปฐมวัย" : "ขั้นพื้นฐาน"}
                      </span>
                    )}
                    <strong>{cleanCode}</strong> {item.title_th}
                  </td>
                  <td>
                    <span className={`pill-status ${quality === "รอการประเมิน" ? "warn" : qualityTone}`}>
                      {quality}
                    </span>
                  </td>
                  <td>
                    <span
                      className="evidence-mini"
                      style={{
                        color: evidenceCount >= 2 ? "#059669" : evidenceCount === 1 ? "#d97706" : "#64748b",
                        fontWeight: evidenceCount > 0 ? 600 : 400,
                      }}
                    >
                      <FileText size={14} />
                      {evidenceCount} ไฟล์
                    </span>
                  </td>
                  <td>{assignee}</td>
                  <td>
                    <span
                      className={`pill-status ${
                        status === "completed"
                          ? "good"
                          : status === "pending_review"
                          ? "warn"
                          : "bad"
                      }`}
                    >
                      {status === "completed"
                        ? "ส่งผลประเมินแล้ว"
                        : status === "pending_review"
                        ? "บันทึกแบบร่าง"
                        : "ยังไม่เริ่มประเมิน"}
                    </span>
                  </td>
                  <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                    <div style={{ display: "inline-flex", gap: 6 }}>
                      {onQuickAttachEvidence && (
                        <button
                          type="button"
                          onClick={() =>
                            onQuickAttachEvidence(
                              isItemEarly ? `ปฐมวัย-${cleanCode}` : cleanCode,
                              isItemEarly
                            )
                          }
                          title="แนบหลักฐานสำหรับตัวชี้วัดนี้"
                          style={{
                            border: "1px solid #bbf7d0",
                            background: "#f0fdf4",
                            color: "#15803d",
                            borderRadius: 6,
                            padding: "4px 8px",
                            fontSize: 10,
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <FolderPlus size={12} /> หลักฐาน
                        </button>
                      )}
                      {onQuickEvaluate && (
                        <button
                          type="button"
                          onClick={() => onQuickEvaluate(cleanCode, isItemEarly)}
                          title="บันทึกคะแนนประเมินตนเอง"
                          style={{
                            border: "1px solid #bfdbfe",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            borderRadius: 6,
                            padding: "4px 8px",
                            fontSize: 10,
                            fontWeight: 600,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Award size={12} /> ประเมิน
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {!filtered.length && (
              <tr>
                <td colSpan={7} className="empty-state">
                  ไม่พบตัวชี้วัดที่ตรงกับเงื่อนไขการค้นหา
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <button className="text-link" onClick={onViewAll}>
        เปิดดูเกณฑ์ สมศ. และตัวชี้วัดทั้งหมดอย่างละเอียด <ChevronRight size={15} />
      </button>
    </section>
  );
}
