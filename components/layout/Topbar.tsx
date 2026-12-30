"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  Menu,
  Search,
  Bell,
  Users,
  LogOut,
  ChevronDown,
  KeyRound,
  X,
  ClipboardCheck,
  FolderOpen,
  Activity,
  ArrowRight,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { LoadState, UserRoleType, Task } from "@/types/database";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import { BASIC_EDUCATION_INDICATORS, EARLY_CHILDHOOD_INDICATORS } from "@/lib/qa-framework";

interface TopbarProps {
  mobileNav: boolean;
  setMobileNav: (open: boolean) => void;
  query: string;
  setQuery: (q: string) => void;
  user: User | null;
  userRole?: UserRoleType | null;
  loadState: LoadState;
  onSignOut: () => void;
  onOpenLogin: () => void;
  onOpenChangePassword?: () => void;
  notificationCount?: number;
  onNotificationClick?: () => void;
  tasks?: Task[];
  onQuickNavigate?: (
    menu: string,
    options?: { indicatorCode?: string; level?: "early" | "basic" }
  ) => void;
}

export function Topbar({
  mobileNav,
  setMobileNav,
  query,
  setQuery,
  user,
  userRole,
  loadState,
  onSignOut,
  onOpenLogin,
  onOpenChangePassword,
  notificationCount = 0,
  onNotificationClick,
  tasks = [],
  onQuickNavigate,
}: TopbarProps) {
  const [focused, setFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const getRoleTitle = (role?: UserRoleType | null) => {
    switch (role) {
      case "admin":
        return "ผู้ดูแลระบบ (Admin)";
      case "school_leadership":
        return "ผู้บริหารสถานศึกษา";
      case "external_evaluator":
        return "ผู้ตรวจประเมินภายนอก";
      default:
        return "ครูผู้รับผิดชอบตัวชี้วัด";
    }
  };

  const quickResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;

    const matchedBasic = BASIC_EDUCATION_INDICATORS.filter((ind) =>
      `${ind.code} ${ind.title} ${ind.description}`.toLowerCase().includes(q)
    ).slice(0, 4);

    const matchedEarly = EARLY_CHILDHOOD_INDICATORS.filter((ind) =>
      `${ind.code} ${ind.title} ${ind.description}`.toLowerCase().includes(q)
    ).slice(0, 3);

    const matchedTasks = tasks
      .filter((t) => `${t.title ?? ""} ${t.description ?? ""} ${t.assignee_name ?? ""}`.toLowerCase().includes(q))
      .slice(0, 3);

    const total = matchedBasic.length + matchedEarly.length + matchedTasks.length;
    return { matchedBasic, matchedEarly, matchedTasks, total };
  }, [query, tasks]);

  return (
    <header className="topbar">
      <button
        className="icon-button menu-toggle"
        aria-label="เปิดเมนู"
        onClick={() => setMobileNav(!mobileNav)}
      >
        <Menu size={22} />
      </button>

      <div ref={searchWrapRef} style={{ position: "relative", flex: 1, maxWidth: 640 }}>
        <div className="searchbox" style={{ maxWidth: "100%" }}>
          <Search size={18} />
          <input
            placeholder="ค้นหาด่วน: รหัสตัวชี้วัด (เช่น 1.1) คำสำคัญ หรือชื่องาน..."
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setFocused(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setFocused(false);
              }
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="ล้างคำค้นหา"
              onClick={() => setQuery("")}
              style={{ borderLeft: "none", padding: "4px", color: "#94a3b8" }}
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Instant Global Quick Search Palette */}
        {focused && quickResults && onQuickNavigate && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 6px)",
              left: 0,
              right: 0,
              background: "#ffffff",
              borderRadius: 12,
              border: "1px solid #dbe5f2",
              boxShadow: "0 16px 38px rgba(15, 34, 60, 0.16)",
              zIndex: 50,
              maxHeight: 420,
              overflowY: "auto",
              padding: 8,
            }}
          >
            {quickResults.total === 0 ? (
              <div style={{ padding: "14px 12px", fontSize: 12, color: "#64748b", textAlign: "center" }}>
                ไม่พบตัวชี้วัดหรืองานที่ตรงกับ &ldquo;{query}&rdquo; —{" "}
                <button
                  type="button"
                  onClick={() => {
                    onQuickNavigate("คลังหลักฐาน", { indicatorCode: query.trim() });
                    setFocused(false);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#2563eb",
                    fontWeight: 600,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  ค้นหาต่อในคลังหลักฐาน
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 6 }}>
                {quickResults.matchedBasic.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", padding: "4px 8px" }}>
                      ตัวชี้วัดการศึกษาขั้นพื้นฐาน
                    </div>
                    {quickResults.matchedBasic.map((ind) => (
                      <div
                        key={`b-${ind.code}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          padding: "7px 10px",
                          borderRadius: 8,
                          background: "#f8fafc",
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#1d4ed8", marginRight: 6 }}>
                            [{ind.code}]
                          </span>
                          <span style={{ fontSize: 12, color: "#1e293b", fontWeight: 500 }}>
                            {ind.title}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickNavigate("ผลการประเมิน", { indicatorCode: ind.code, level: "basic" });
                              setFocused(false);
                            }}
                            style={{
                              fontSize: 11,
                              padding: "3px 8px",
                              borderRadius: 6,
                              border: "1px solid #bfdbfe",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              fontWeight: 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <ClipboardCheck size={12} /> ประเมิน
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickNavigate("คลังหลักฐาน", { indicatorCode: ind.code, level: "basic" });
                              setFocused(false);
                            }}
                            style={{
                              fontSize: 11,
                              padding: "3px 8px",
                              borderRadius: 6,
                              border: "1px solid #bbf7d0",
                              background: "#f0fdf4",
                              color: "#15803d",
                              fontWeight: 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <FolderOpen size={12} /> หลักฐาน
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {quickResults.matchedEarly.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", padding: "4px 8px" }}>
                      ตัวชี้วัดการศึกษาปฐมวัย
                    </div>
                    {quickResults.matchedEarly.map((ind) => (
                      <div
                        key={`e-${ind.code}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          padding: "7px 10px",
                          borderRadius: 8,
                          background: "#fff5f8",
                          marginBottom: 4,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#e11d48", marginRight: 6 }}>
                            [ปฐมวัย {ind.code}]
                          </span>
                          <span style={{ fontSize: 12, color: "#1e293b", fontWeight: 500 }}>
                            {ind.title}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickNavigate("ผลการประเมิน", { indicatorCode: ind.code, level: "early" });
                              setFocused(false);
                            }}
                            style={{
                              fontSize: 11,
                              padding: "3px 8px",
                              borderRadius: 6,
                              border: "1px solid #fecdd3",
                              background: "#ffffff",
                              color: "#be123c",
                              fontWeight: 600,
                            }}
                          >
                            ประเมิน
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickNavigate("คลังหลักฐาน", { indicatorCode: `ปฐมวัย-${ind.code}`, level: "early" });
                              setFocused(false);
                            }}
                            style={{
                              fontSize: 11,
                              padding: "3px 8px",
                              borderRadius: 6,
                              border: "1px solid #bbf7d0",
                              background: "#f0fdf4",
                              color: "#15803d",
                              fontWeight: 600,
                            }}
                          >
                            หลักฐาน
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {quickResults.matchedTasks.length > 0 && (
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", padding: "4px 8px" }}>
                      งานติดตามที่เกี่ยวข้อง
                    </div>
                    {quickResults.matchedTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onQuickNavigate("งานติดตาม");
                          setFocused(false);
                        }}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "7px 10px",
                          borderRadius: 8,
                          border: "none",
                          background: "#f8fafc",
                          cursor: "pointer",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ fontSize: 12, color: "#1e293b", display: "flex", alignItems: "center", gap: 6 }}>
                          <Activity size={13} color="#2563eb" />
                          {t.title}
                        </span>
                        <ArrowRight size={13} color="#64748b" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="top-actions">
        <PwaInstallButton />

        <button
          className="icon-button notification"
          aria-label="การแจ้งเตือนงานติดตาม"
          title={`${notificationCount} งานที่ต้องดำเนินการ (คลิกเพื่อเปิดดูงานติดตาม)`}
          onClick={onNotificationClick}
        >
          <Bell size={21} />
          {notificationCount > 0 && <i>{notificationCount}</i>}
        </button>

        {user ? (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div className="profile-button" style={{ cursor: "default" }}>
              <div className="avatar">
                <Users size={18} />
              </div>
              <span>
                <strong>{user.email}</strong>
                <small>{getRoleTitle(userRole)}</small>
              </span>
            </div>

            {onOpenChangePassword && (
              <button
                type="button"
                className="icon-button"
                onClick={onOpenChangePassword}
                title="เปลี่ยนรหัสผ่านส่วนตัว"
                aria-label="เปลี่ยนรหัสผ่านส่วนตัว"
                style={{
                  background: "#ffffff",
                  border: "1px solid #dce8f6",
                  color: "#1d4ed8",
                  cursor: "pointer",
                }}
              >
                <KeyRound size={17} />
              </button>
            )}

            <button
              type="button"
              className="icon-button"
              onClick={onSignOut}
              title="ออกจากระบบ"
              aria-label="ออกจากระบบ"
              style={{
                background: "#ffffff",
                border: "1px solid #fecaca",
                color: "#dc2626",
                cursor: "pointer",
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
        ) : (
          <button className="profile-button" onClick={onOpenLogin}>
            <div className="avatar">
              <Users size={18} />
            </div>
            <span>
              <strong>เข้าสู่ระบบ</strong>
              <small>
                {loadState === "mock" ? "โหมดสาธิต" : "เข้าสู่ระบบเพื่อจัดการ"}
              </small>
            </span>
            <ChevronDown size={16} />
          </button>
        )}
      </div>
    </header>
  );
}
