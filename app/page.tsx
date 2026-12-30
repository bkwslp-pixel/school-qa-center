"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { Shield } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import type { School, Task, Indicator, LoadState, UserRoleType } from "@/types/database";
import { useNotification } from "@/components/ui/NotificationProvider";

import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { WelcomeBanner } from "@/components/dashboard/WelcomeBanner";
import { EcosystemProgressWidget } from "@/components/dashboard/EcosystemProgressWidget";
import { StatGrid } from "@/components/dashboard/StatGrid";
import { AnalyticsGrid } from "@/components/dashboard/AnalyticsGrid";
import { IndicatorsTable } from "@/components/dashboard/IndicatorsTable";
import { TasksWidget } from "@/components/dashboard/TasksWidget";

import { EcosystemPlanModule } from "@/components/modules/EcosystemPlanModule";
import { StandardsModule } from "@/components/modules/StandardsModule";
import { EvidenceModule } from "@/components/modules/EvidenceModule";
import { EvaluationsModule } from "@/components/modules/EvaluationsModule";
import { TasksModule } from "@/components/modules/TasksModule";
import { ReportsModule } from "@/components/modules/ReportsModule";
import { UsersModule } from "@/components/modules/UsersModule";
import { SettingsModule } from "@/components/modules/SettingsModule";

import { LoginModal } from "@/components/auth/LoginModal";
import { InvitePasswordModal } from "@/components/auth/InvitePasswordModal";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";

import { BASIC_EDUCATION_INDICATORS, EARLY_CHILDHOOD_INDICATORS } from "@/lib/qa-framework";
import { loadLocalEvaluations, scoreToQualityLabel } from "@/lib/evaluation-store";

const buildBaseBasicIndicators = (): Indicator[] =>
  BASIC_EDUCATION_INDICATORS.map((ind) => ({
    id: `ind-be-${ind.code}`,
    code: ind.code,
    title_th: ind.title,
    standard_id:
      ind.standardCode === "มาตรฐานที่ ๑" ? "s1" : ind.standardCode === "มาตรฐานที่ ๒" ? "s2" : "s3",
    quality_level: "รอการประเมิน",
    evidence_count: 0,
    responsible_person: "คณะกรรมการประกันคุณภาพและกลุ่มสาระการเรียนรู้",
    status: "not_started",
    weight: ind.weight,
    education_level: "basic_education",
  }));

const buildBaseEarlyIndicators = (): Indicator[] =>
  EARLY_CHILDHOOD_INDICATORS.map((ind) => ({
    id: `ind-ec-${ind.code}`,
    code: `ปฐมวัย-${ind.code}`,
    title_th: ind.title,
    standard_id:
      ind.standardCode === "มาตรฐานที่ ๑" ? "s1" : ind.standardCode === "มาตรฐานที่ ๒" ? "s2" : "s3",
    quality_level: "รอการประเมิน",
    evidence_count: 0,
    responsible_person: "คณะครูปฐมวัยและฝ่ายวิชาการ",
    status: "not_started",
    weight: ind.weight,
    education_level: "early_childhood",
  }));

const educationLevels = ["ทุกระดับ", "ปฐมวัย", "ประถมศึกษา", "มัธยมศึกษา"];

export default function DashboardPage() {
  const { showToast } = useNotification();
  const [activeMenu, setActiveMenu] = useState("หน้าหลัก");
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState("");
  const [schoolYear, setSchoolYear] = useState("2567");
  const [availableYears, setAvailableYears] = useState<string[]>(["2569", "2568", "2567", "2566"]);
  const [assessmentScope, setAssessmentScope] = useState("ทั้งภายในและภายนอก");
  const [selectedLevel, setSelectedLevel] = useState("ทุกระดับ");

  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRoleType | null>(null);
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const isAdminOrLeadership = Boolean(
    userRole === "admin" ||
    userRole === "school_leadership" ||
    user?.email === "bkwslp@gmail.com"
  );

  // Auth form states
  const [showLogin, setShowLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  // Invite & recovery form states
  const [showInvitePassword, setShowInvitePassword] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [invitePassword, setInvitePassword] = useState("");
  const [invitePasswordConfirm, setInvitePasswordConfirm] = useState("");
  const [invitePasswordMessage, setInvitePasswordMessage] = useState("");

  // Live Data states (Clean Production State)
  const [school, setSchool] = useState<School | null>({
    id: "",
    name: "โรงเรียนเทศบาล ๑ บ้านกลาง",
    district: "อำเภอเมืองลำพูน",
    province: "จังหวัดลำพูน",
    affiliation: "สังกัดเทศบาลตำบลบ้านกลาง กรมส่งเสริมการปกครองท้องถิ่น",
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dbIndicators, setDbIndicators] = useState<Indicator[]>([]);
  const [liveEvidenceRows, setLiveEvidenceRows] = useState<
    Array<{ code?: string; academic_year?: string | null }>
  >([]);
  const [liveEvalScores, setLiveEvalScores] = useState<{
    basic: Record<string, { score: number; status: string }>;
    early: Record<string, { score: number; status: string }>;
  }>({ basic: {}, early: {} });
  const [evalRefreshTick, setEvalRefreshTick] = useState(0);
  const [evidenceCount, setEvidenceCount] = useState(0);

  // Cross-module deep-linking states
  const [evidenceDeepLink, setEvidenceDeepLink] = useState<{
    code?: string | null;
    level?: "early" | "basic";
  }>({});
  const [evalDeepLink, setEvalDeepLink] = useState<{
    standardId?: string | null;
    code?: string | null;
    level?: "early" | "basic";
  }>({});

  // Synchronize menu with URL query parameters and browser navigation history
  const handleSelectMenu = useCallback((menu: string) => {
    setActiveMenu(menu);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (menu === "หน้าหลัก") {
        url.searchParams.delete("menu");
      } else {
        url.searchParams.set("menu", menu);
      }
      window.history.pushState({ menu }, "", url.toString());
    }
  }, []);

  const handleSelectYear = useCallback((yr: string) => {
    setSchoolYear(yr);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("year", yr);
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const loadData = useCallback(async (sb: SupabaseClient) => {
    try {
      const [
        schoolsRes,
        evidenceRes,
        evidenceListRes,
        tasksRes,
        indicatorsRes,
        yearsRes,
        cyclesRes,
        evaluationsRes,
      ] = await Promise.all([
        sb.from("schools").select("id,name,province,district,affiliation,code,address,phone,website").limit(1).maybeSingle(),
        sb.from("evidence_records").select("id", { count: "exact", head: true }),
        sb
          .from("evidence_records")
          .select("id,description,file_path,academic_year,evidence_links(indicators(code))"),
        sb.from("tasks").select("id,title,status,due_at,priority,description").order("due_at", { ascending: true }).limit(50),
        sb.from("indicators").select("id,code,title_th,standard_id,weight,target_score").order("sort_order"),
        sb.from("academic_years").select("year, is_active").order("year", { ascending: false }),
        sb.from("evaluation_cycles").select("id, title"),
        sb.from("evaluations").select("evaluation_cycle_id, self_score, status, indicators(code)"),
      ]);

      const firstError =
        schoolsRes.error ||
        evidenceRes.error ||
        tasksRes.error ||
        indicatorsRes.error;

      if (firstError) {
        console.warn("Supabase live read message (using clean initial state):", firstError.message);
        setLoadState("live");
        return;
      }

      if (schoolsRes.data) {
        setSchool(schoolsRes.data as School);
      }
      if (typeof evidenceRes.count === "number") {
        setEvidenceCount(evidenceRes.count);
      }
      if (evidenceListRes.data) {
        const parsedEv = (
          evidenceListRes.data as Array<{
            description?: string | null;
            file_path?: string | null;
            academic_year?: string | null;
            evidence_links?: Array<{ indicators?: { code?: string } | null }> | null;
          }>
        ).map((item) => {
          const tag = item.description?.match(/\[ตัวชี้วัด:\s*([^\]]+)\]/)?.[1]?.trim();
          const pathPart = item.file_path?.split("/")?.[1];
          const code =
            item.evidence_links?.[0]?.indicators?.code ||
            tag ||
            (pathPart && /^(\d+\.\d+|ปฐมวัย-\d+\.\d+)$/.test(pathPart) ? pathPart : undefined);
          return { code, academic_year: item.academic_year };
        });
        setLiveEvidenceRows(parsedEv);
      }
      if (tasksRes.data) {
        setTasks(tasksRes.data as Task[]);
      }
      if (indicatorsRes.data && indicatorsRes.data.length > 0) {
        setDbIndicators(indicatorsRes.data as Indicator[]);
      }

      if (evaluationsRes?.data && evaluationsRes.data.length > 0) {
        const earlyCycleIds = new Set(
          (cyclesRes?.data ?? [])
            .filter((c: { title?: string }) => c.title?.includes("ปฐมวัย"))
            .map((c: { id: string }) => c.id)
        );
        const basicScores: Record<string, { score: number; status: string }> = {};
        const earlyScores: Record<string, { score: number; status: string }> = {};

        (
          evaluationsRes.data as unknown as Array<{
            evaluation_cycle_id: string;
            self_score?: number | string | null;
            status?: string | null;
            indicators?: { code?: string } | null;
          }>
        ).forEach((row) => {
          const rawCode = row.indicators?.code;
          if (!rawCode) return;
          const score = row.self_score ? Math.round(Number(row.self_score)) : 0;
          const st = row.status || "draft";
          if (rawCode.startsWith("ปฐมวัย-") || earlyCycleIds.has(row.evaluation_cycle_id)) {
            earlyScores[rawCode.replace(/^ปฐมวัย-/, "")] = { score, status: st };
          } else {
            basicScores[rawCode] = { score, status: st };
          }
        });
        setLiveEvalScores({ basic: basicScores, early: earlyScores });
      }

      // Dynamic academic years from academic_years table
      const allFoundYears = new Set<string>(["2569", "2568", "2567", "2566"]);
      if (yearsRes?.data && yearsRes.data.length > 0) {
        yearsRes.data.forEach((r: { year: string; is_active?: boolean }) => {
          if (r.year) allFoundYears.add(r.year);
          if (r.is_active && typeof window !== "undefined" && !window.location.search.includes("year=")) {
            setSchoolYear((prev) => (prev === "2567" ? r.year : prev));
          }
        });
      }
      const sortedYears = Array.from(allFoundYears).sort((a, b) => b.localeCompare(a));
      setAvailableYears(sortedYears);

      setLoadState("live");
    } catch (err) {
      console.error("Load data error:", err);
      setLoadState("live");
    }
  }, []);

  const handleAddAcademicYear = useCallback(
    async (newYear: string) => {
      const clean = newYear.trim();
      if (!clean) return;

      setAvailableYears((prev) => {
        const next = Array.from(new Set([clean, ...prev])).sort((a, b) => b.localeCompare(a));
        return next;
      });
      handleSelectYear(clean);

      if (client) {
        try {
          const isValidSchoolUuid =
            Boolean(school?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(school.id));
          if (isValidSchoolUuid && school?.id) {
            await client.from("academic_years").upsert(
              {
                school_id: school.id,
                year: clean,
                is_active: true,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "school_id,year" }
            );
          }
        } catch (err) {
          console.warn("Save academic year error:", err);
        }
      }
      showToast(`เพิ่มปีการศึกษา ${clean} เข้าสู่ระบบเรียบร้อยแล้ว`, "success", "บันทึกข้อมูลสำเร็จ");
    },
    [client, school?.id, showToast, handleSelectYear]
  );

  useEffect(() => {
    // 1. Check URL parameters on mount and listen to popstate (browser back/forward)
    let popstateCleanup: (() => void) | undefined;
    if (typeof window !== "undefined") {
      const applyUrlParams = () => {
        const params = new URLSearchParams(window.location.search);
        const menuParam = params.get("menu");
        const yearParam = params.get("year");
        const VALID_MENUS = [
          "หน้าหลัก",
          "วงจร QA & นโยบาย",
          "มาตรฐานและตัวชี้วัด",
          "คลังหลักฐาน",
          "ผลการประเมิน",
          "งานติดตาม",
          "รายงาน",
          "จัดการผู้ใช้",
          "ตั้งค่าระบบ",
        ];
        if (menuParam && VALID_MENUS.includes(menuParam)) {
          setActiveMenu(menuParam);
        }
        if (yearParam && /^\d{4}$/.test(yearParam)) {
          setSchoolYear(yearParam);
        }
      };

      applyUrlParams();
      window.addEventListener("popstate", applyUrlParams);
      popstateCleanup = () => window.removeEventListener("popstate", applyUrlParams);

      // Check invite or reset tokens in URL hash
      const authParams = new URLSearchParams(window.location.hash.slice(1));
      const linkError = authParams.get("error_description");
      if (linkError) {
        const expired = /expired|invalid/i.test(linkError);
        setShowLogin(true);
        setAuthMessage(
          expired
            ? "ลิงก์ยืนยันหมดอายุหรือถูกใช้แล้ว กรุณาเข้าสู่ระบบหรือขอลิงก์ตั้งรหัสผ่านใหม่"
            : `ยืนยันบัญชีไม่สำเร็จ: ${linkError}`
        );
      }
      if (["invite", "recovery"].includes(authParams.get("type") ?? "")) {
        setShowInvitePassword(true);
      }
    }

    const sb = getSupabase();
    setClient(sb);

    if (!sb) {
      setLoadState("mock");
      return () => {
        popstateCleanup?.();
      };
    }

    const fetchUserRole = async (currentUser: User, sbClient: SupabaseClient) => {
      try {
        const { data: roleRow } = await sbClient
          .from("user_roles")
          .select("role")
          .eq("user_id", currentUser.id)
          .maybeSingle();

        if (roleRow?.role) {
          setUserRole(roleRow.role as UserRoleType);
        } else if (currentUser.email === "bkwslp@gmail.com") {
          setUserRole("admin");
        } else {
          setUserRole("teacher");
        }
      } catch (err) {
        console.warn("fetchUserRole err:", err);
        if (currentUser.email === "bkwslp@gmail.com") {
          setUserRole("admin");
        } else {
          setUserRole("teacher");
        }
      }
    };

    sb.auth.getUser().then(({ data }) => {
      setUser(data.user);
      if (data.user) {
        void fetchUserRole(data.user, sb);
      } else {
        setUserRole(null);
      }
      void loadData(sb);
    });

    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        void fetchUserRole(session.user, sb);
        window.setTimeout(() => void loadData(sb), 0);
      } else {
        setUserRole(null);
        setLoadState("live");
      }
    });

    return () => {
      popstateCleanup?.();
      subscription.unsubscribe();
    };
  }, [loadData]);

  // Auth Handlers
  async function handleSignIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client) return;
    setAuthBusy(true);
    setAuthMessage("");
    const { error } = await client.auth.signInWithPassword({ email, password });
    setAuthBusy(false);
    if (error) {
      let friendlyMsg = error.message;
      if (error.message.includes("Invalid login credentials")) {
        friendlyMsg = "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
      } else if (error.message.includes("Email not confirmed")) {
        friendlyMsg = "อีเมลนี้ยังไม่ได้รับการยืนยัน กรุณาติดต่อผู้ดูแลระบบ";
      } else if (error.message.includes("Too many requests")) {
        friendlyMsg = "คุณพยายามเข้าสู่ระบบถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง";
      }
      setAuthMessage("เข้าสู่ระบบไม่สำเร็จ: " + friendlyMsg);
    } else {
      setShowLogin(false);
      setPassword("");
      setAuthMessage("");
    }
  }

  async function handleSendPasswordRecovery() {
    if (!client) return;
    if (!email) {
      setAuthMessage("กรุณากรอกอีเมลก่อนขอลิงก์ตั้งรหัสผ่านใหม่");
      return;
    }
    setAuthBusy(true);
    setAuthMessage("");
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    });
    setAuthBusy(false);
    setAuthMessage(
      error
        ? "ส่งลิงก์ไม่สำเร็จ: " + error.message
        : "ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลของท่านเรียบร้อยแล้ว"
    );
  }

  async function handleSignOut() {
    if (!client) return;
    await client.auth.signOut();
    setUser(null);
    setUserRole(null);
  }

  async function handleSetInvitedUserPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client) return;
    if (invitePassword !== invitePasswordConfirm) {
      setInvitePasswordMessage("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }
    setAuthBusy(true);
    setInvitePasswordMessage("");
    const { error } = await client.auth.updateUser({ password: invitePassword });
    setAuthBusy(false);
    if (error) {
      setInvitePasswordMessage("ตั้งรหัสผ่านไม่สำเร็จ: " + error.message);
    } else {
      setInvitePassword("");
      setInvitePasswordConfirm("");
      setInvitePasswordMessage(
        "ตั้งรหัสผ่านเรียบร้อยแล้ว คุณสามารถเข้าใช้งานระบบประกันคุณภาพได้ทันที"
      );
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", window.location.pathname);
      }
    }
  }

  // Compute enriched indicators, readiness, and KPI summaries dynamically by schoolYear & selectedLevel
  const dashboardComputed = useMemo(() => {
    void evalRefreshTick;
    const localBasic = loadLocalEvaluations(schoolYear, "basic");
    const localEarly = loadLocalEvaluations(schoolYear, "early");

    const dbUuidByCode = new Map<string, string>();
    dbIndicators.forEach((d) => dbUuidByCode.set(d.code, d.id));

    const yearEvCounts: Record<string, number> = {};
    let yearTotalEvidence = 0;
    liveEvidenceRows.forEach((ev) => {
      if (!ev.academic_year || ev.academic_year === schoolYear) {
        yearTotalEvidence += 1;
        if (ev.code) {
          yearEvCounts[ev.code] = (yearEvCounts[ev.code] || 0) + 1;
        }
      }
    });

    const enrichedBasic: Indicator[] = buildBaseBasicIndicators().map((base) => {
      const local = localBasic[base.code];
      const live = liveEvalScores.basic[base.code];
      const score = live?.score || local?.selfScore || 0;
      const rawSt = live?.status || local?.status;
      const evCount = yearEvCounts[base.code] || 0;
      return {
        ...base,
        id: dbUuidByCode.get(base.code) || base.id,
        evaluation_score: score,
        quality_level: scoreToQualityLabel(score),
        evidence_count: evCount,
        status:
          score > 0
            ? rawSt === "submitted" || rawSt === "verified" || rawSt === "approved"
              ? "completed"
              : "pending_review"
            : "not_started",
      };
    });

    const enrichedEarly: Indicator[] = buildBaseEarlyIndicators().map((base) => {
      const clean = base.code.replace(/^ปฐมวัย-/, "");
      const local = localEarly[clean];
      const live = liveEvalScores.early[clean];
      const score = live?.score || local?.selfScore || 0;
      const rawSt = live?.status || local?.status;
      const evCount = yearEvCounts[base.code] || 0;
      return {
        ...base,
        id: dbUuidByCode.get(base.code) || base.id,
        evaluation_score: score,
        quality_level: scoreToQualityLabel(score),
        evidence_count: evCount,
        status:
          score > 0
            ? rawSt === "submitted" || rawSt === "verified" || rawSt === "approved"
              ? "completed"
              : "pending_review"
            : "not_started",
      };
    });

    const activeIndicators =
      selectedLevel === "ปฐมวัย"
        ? enrichedEarly
        : selectedLevel === "ทุกระดับ"
        ? [...enrichedBasic, ...enrichedEarly]
        : enrichedBasic;

    const summary = { excellent: 0, good: 0, medium: 0, fair: 0, needsWork: 0, unrated: 0 };
    activeIndicators.forEach((ind) => {
      const s = ind.evaluation_score ?? 0;
      if (s >= 5) summary.excellent += 1;
      else if (s === 4) summary.good += 1;
      else if (s === 3) summary.medium += 1;
      else if (s === 2) summary.fair += 1;
      else if (s === 1) summary.needsWork += 1;
      else summary.unrated += 1;
    });

    const calcReadiness = (list: Indicator[]) => {
      if (!list.length) return 0;
      const pts = list.reduce((acc, item) => {
        const evalPt = (item.evaluation_score ?? 0) > 0 ? 0.5 : 0;
        const evPt = Math.min(0.5, ((item.evidence_count ?? 0) / 2) * 0.5);
        return acc + evalPt + evPt;
      }, 0);
      return Math.round((pts / list.length) * 100);
    };

    const pendingTasks = tasks.filter((t) => t.status !== "completed");
    const nowMs = Date.now();
    const overdueTasks = pendingTasks.filter(
      (t) => t.due_at && new Date(t.due_at).getTime() < nowMs
    );

    return {
      allIndicatorsForDropdowns: [...enrichedBasic, ...enrichedEarly],
      activeIndicators,
      indicatorCount: activeIndicators.length,
      pendingEvalCount: summary.unrated,
      effectiveEvidenceCount: liveEvidenceRows.length > 0 ? yearTotalEvidence : evidenceCount,
      pendingTaskCount: pendingTasks.length,
      overdueTaskCount: overdueTasks.length,
      evaluationsSummary: summary,
      readinessByLevel: {
        earlyPercent: calcReadiness(enrichedEarly),
        basicPercent: calcReadiness(enrichedBasic),
      },
    };
  }, [
    schoolYear,
    selectedLevel,
    dbIndicators,
    liveEvidenceRows,
    liveEvalScores,
    evidenceCount,
    tasks,
    evalRefreshTick,
  ]);

  const handleNavigateToEvidence = useCallback(
    (code?: string, level?: "early" | "basic") => {
      setEvidenceDeepLink({ code: code ?? null, level });
      handleSelectMenu("คลังหลักฐาน");
    },
    [handleSelectMenu]
  );

  const handleNavigateToEvaluations = useCallback(
    (opts?: { standardId?: string; code?: string; level?: "early" | "basic" }) => {
      setEvalDeepLink({
        standardId: opts?.standardId ?? null,
        code: opts?.code ?? null,
        level: opts?.level,
      });
      handleSelectMenu("ผลการประเมิน");
    },
    [handleSelectMenu]
  );

  return (
    <main className="app-shell">
      {/* Sidebar Navigation */}
      <Sidebar
        activeMenu={activeMenu}
        setActiveMenu={handleSelectMenu}
        mobileNav={mobileNav}
        setMobileNav={setMobileNav}
        school={school}
        schoolYear={schoolYear}
        setSchoolYear={handleSelectYear}
        availableYears={availableYears}
        isAdminOrLeadership={isAdminOrLeadership}
      />

      {/* Main Area */}
      <section className="main-area">
        {/* Topbar */}
        <Topbar
          mobileNav={mobileNav}
          setMobileNav={setMobileNav}
          query={query}
          setQuery={setQuery}
          user={user}
          userRole={userRole}
          loadState={loadState}
          onSignOut={handleSignOut}
          onOpenLogin={() => setShowLogin(true)}
          onOpenChangePassword={() => setShowChangePassword(true)}
          notificationCount={dashboardComputed.pendingTaskCount}
          onNotificationClick={() => handleSelectMenu("งานติดตาม")}
          tasks={tasks}
          onQuickNavigate={(menu, options) => {
            if (menu === "คลังหลักฐาน") {
              handleNavigateToEvidence(options?.indicatorCode, options?.level);
            } else if (menu === "ผลการประเมิน") {
              handleNavigateToEvaluations({
                code: options?.indicatorCode,
                level: options?.level,
              });
            } else {
              handleSelectMenu(menu);
            }
          }}
        />

        <div className="content">
          {/* Menu Router */}
          {activeMenu === "หน้าหลัก" && (
            <>
              <WelcomeBanner
                levels={educationLevels}
                selectedLevel={selectedLevel}
                setSelectedLevel={setSelectedLevel}
                schoolYear={schoolYear}
                setSchoolYear={handleSelectYear}
                availableYears={availableYears}
                onAddAcademicYear={handleAddAcademicYear}
                isAdminOrLeadership={isAdminOrLeadership}
                assessmentScope={assessmentScope}
                setAssessmentScope={setAssessmentScope}
                onRefresh={() => client && void loadData(client)}
              />

              <EcosystemProgressWidget
                academicYear={schoolYear}
                refreshTick={evalRefreshTick}
                onOpenEcosystem={() => handleSelectMenu("วงจร QA & นโยบาย")}
              />

              <StatGrid
                indicatorCount={dashboardComputed.indicatorCount}
                evidenceCount={dashboardComputed.effectiveEvidenceCount}
                pendingCount={dashboardComputed.pendingEvalCount}
                taskCount={dashboardComputed.pendingTaskCount}
                overdueTaskCount={dashboardComputed.overdueTaskCount}
              />

              <AnalyticsGrid
                totalIndicators={dashboardComputed.indicatorCount}
                assessmentScope={assessmentScope}
                readinessByLevel={dashboardComputed.readinessByLevel}
                evaluationsSummary={dashboardComputed.evaluationsSummary}
              />

              <IndicatorsTable
                indicators={dashboardComputed.activeIndicators}
                selectedLevel={selectedLevel}
                loadState={loadState}
                hasUser={Boolean(user)}
                onViewAll={() => handleSelectMenu("มาตรฐานและตัวชี้วัด")}
                onQuickAttachEvidence={(code, isEarly) =>
                  handleNavigateToEvidence(code, isEarly ? "early" : "basic")
                }
                onQuickEvaluate={(code, isEarly) =>
                  handleNavigateToEvaluations({ code, level: isEarly ? "early" : "basic" })
                }
                query={query}
              />

              <TasksWidget
                tasks={tasks.slice(0, 8)}
                onViewAllTasks={() => handleSelectMenu("งานติดตาม")}
              />
            </>
          )}

          {activeMenu === "วงจร QA & นโยบาย" && (
            <EcosystemPlanModule
              school={school}
              user={user}
              client={client}
              academicYear={schoolYear}
              onNavigateMenu={(menu) => handleSelectMenu(menu)}
              onEcosystemUpdated={() => setEvalRefreshTick((t) => t + 1)}
            />
          )}

          {activeMenu === "มาตรฐานและตัวชี้วัด" && (
            <StandardsModule
              indicators={dashboardComputed.allIndicatorsForDropdowns}
              onBack={() => handleSelectMenu("หน้าหลัก")}
              onNavigateToEvaluations={(standardId, level) =>
                handleNavigateToEvaluations({ standardId, level })
              }
              onNavigateToEvidence={(code, level) => handleNavigateToEvidence(code, level)}
            />
          )}

          {activeMenu === "คลังหลักฐาน" && (
            <EvidenceModule
              school={school}
              user={user}
              client={client}
              indicators={dashboardComputed.allIndicatorsForDropdowns}
              academicYear={schoolYear}
              initialIndicatorCode={evidenceDeepLink.code}
              initialLevel={evidenceDeepLink.level}
              onClearInitialFilter={() => setEvidenceDeepLink({})}
              onEvidenceCountChange={(count) => {
                setEvidenceCount(count);
                if (client) void loadData(client);
              }}
            />
          )}

          {activeMenu === "ผลการประเมิน" && (
            <EvaluationsModule
              school={school}
              user={user}
              client={client}
              indicators={dashboardComputed.allIndicatorsForDropdowns}
              academicYear={schoolYear}
              initialStandardId={evalDeepLink.standardId}
              initialIndicatorCode={evalDeepLink.code}
              initialLevel={evalDeepLink.level}
              onNavigateToEvidence={(code, level) => handleNavigateToEvidence(code, level)}
              onEvaluationsSaved={() => {
                setEvalRefreshTick((t) => t + 1);
                if (client) void loadData(client);
              }}
            />
          )}

          {activeMenu === "งานติดตาม" && (
            <TasksModule
              initialTasks={tasks}
              school={school}
              user={user}
              client={client}
              indicators={dashboardComputed.allIndicatorsForDropdowns}
              onTasksChange={() => client && void loadData(client)}
            />
          )}

          {activeMenu === "รายงาน" && (
            <ReportsModule
              school={school}
              academicYear={schoolYear}
              client={client}
            />
          )}

          {activeMenu === "จัดการผู้ใช้" && (
            isAdminOrLeadership ? (
              <UsersModule
                client={client}
                school={school}
                currentUser={user}
                currentUserRole={userRole}
              />
            ) : (
              <div className="panel" style={{ padding: "48px 24px", textAlign: "center", maxWidth: 640, margin: "40px auto", borderRadius: 16 }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#fef3c7", color: "#d97706", display: "grid", placeItems: "center", margin: "0 auto 16px" }}>
                  <Shield size={32} />
                </div>
                <h2 style={{ fontSize: 20, color: "#1e3a5f", margin: "0 0 8px" }}>
                  สงวนสิทธิ์เฉพาะผู้ดูแลระบบและฝ่ายบริหาร
                </h2>
                <p style={{ color: "#64748b", fontSize: 13, lineHeight: 1.8, margin: "0 0 24px" }}>
                  เมนูนี้สำหรับการบริหารจัดการสิทธิ์บัญชีผู้ใช้งานตามนโยบายความปลอดภัย (RBAC)<br />
                  สำหรับคุณครูผู้รับผิดชอบตัวชี้วัด ท่านสามารถอัปโหลดเอกสารหลักฐาน บันทึกคะแนนประเมินตนเอง และติดตามภารกิจได้ที่เมนู <strong>&ldquo;คลังหลักฐาน&rdquo;</strong> และ <strong>&ldquo;ผลการประเมิน&rdquo;</strong> ได้ตามปกติ
                </p>
                <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                  <button className="primary-button" onClick={() => handleSelectMenu("หน้าหลัก")}>
                    กลับสู่หน้าหลัก
                  </button>
                  {!user && (
                    <button
                      className="primary-button"
                      style={{ background: "#f1f5f9", color: "#334155" }}
                      onClick={() => setShowLogin(true)}
                    >
                      เข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ
                    </button>
                  )}
                </div>
              </div>
            )
          )}

          {activeMenu === "ตั้งค่าระบบ" && (
            isAdminOrLeadership ? (
              <SettingsModule
                school={school}
                client={client}
                user={user}
                currentYearProp={schoolYear}
                availableYears={availableYears}
                onAddAcademicYear={handleAddAcademicYear}
                onYearChange={(y) => handleSelectYear(y)}
                onUpdateSchool={(updated) =>
                  setSchool((prev) => (prev ? { ...prev, ...updated } : (updated as School)))
                }
              />
            ) : (
              <div className="panel" style={{ padding: "48px 24px", textAlign: "center", maxWidth: 640, margin: "40px auto", borderRadius: 16 }}>
                <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#fef3c7", color: "#d97706", display: "grid", placeItems: "center", margin: "0 auto 16px" }}>
                  <Shield size={32} />
                </div>
                <h2 style={{ fontSize: 20, color: "#1e3a5f", margin: "0 0 8px" }}>
                  สงวนสิทธิ์เฉพาะผู้ดูแลระบบและฝ่ายบริหาร
                </h2>
                <p style={{ color: "#64748b", fontSize: 13, lineHeight: 1.8, margin: "0 0 24px" }}>
                  เมนูการตั้งค่าข้อมูลพื้นฐานของโรงเรียนสงวนสิทธิ์เฉพาะฝ่ายบริหารและผู้ดูแลระบบเท่านั้น
                </p>
                <button className="primary-button" onClick={() => handleSelectMenu("หน้าหลัก")}>
                  กลับสู่หน้าหลัก
                </button>
              </div>
            )
          )}

          {/* Footer */}
          <footer className="footer">
            <span>
              School QA Bkms1 v2.0 | พัฒนาสำหรับโรงเรียนเทศบาล ๑ บ้านกลาง จังหวัดลำพูน
            </span>
            <span>ระบบบริหารจัดการข้อมูลการประกันคุณภาพการศึกษา (IQA & EQA)</span>
          </footer>
        </div>
      </section>

      {/* Login Modal */}
      <LoginModal
        isOpen={showLogin}
        onClose={() => setShowLogin(false)}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        onSignIn={handleSignIn}
        onSendPasswordRecovery={handleSendPasswordRecovery}
        authBusy={authBusy}
        authMessage={authMessage}
        client={client}
      />

      {/* Invite / Recovery Password Modal */}
      <InvitePasswordModal
        isOpen={showInvitePassword && Boolean(user)}
        onClose={() => setShowInvitePassword(false)}
        password={invitePassword}
        setPassword={setInvitePassword}
        confirmPassword={invitePasswordConfirm}
        setConfirmPassword={setInvitePasswordConfirm}
        onSubmit={handleSetInvitedUserPassword}
        authBusy={authBusy}
        message={invitePasswordMessage}
        client={client}
      />

      {/* Change Password Modal for logged-in user */}
      <ChangePasswordModal
        isOpen={showChangePassword && Boolean(user)}
        onClose={() => setShowChangePassword(false)}
        user={user}
        client={client}
      />
    </main>
  );
}
