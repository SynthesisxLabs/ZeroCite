"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderKanban,
  GitBranch,
  Globe,
  HelpCircle,
  Home,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  Loader2,
  LogOut,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  Rocket,
  Search,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Terminal,
  Users,
  Zap,
} from "lucide-react";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";
import {
  STAGE_PRESETS,
  useAuditWorkbench,
  type PreviewSurface,
  type SessionTelemetryLog,
} from "@/hooks/use-audit-workbench";
import type { AuditReportPayload, SupportedCountry } from "@/lib/geo/types";
import type { SanitizedAccountTelemetry } from "@/lib/scrapingdog/types";
import { AuditLoadingState } from "../audit/audit-loading-state";
import { DiagnosisLens } from "../audit/diagnosis-lens";
import { PreviewLens } from "../audit/preview-lens";
import { RawTelemetryLens } from "../audit/raw-telemetry-lens";
import { TesseraBenchmarkView } from "./tessera-benchmark-view";
import { TesseraCloudView, type CloudSectionTab } from "./tessera-cloud-view";

type DashboardTab =
  | "summary"
  | "matrix"
  | "preview"
  | "diff"
  | "telemetry"
  | "benchmark"
  | "cloud";

type ActivityFilter = "all" | "cached" | "live";

interface MonitorSummary {
  id: string;
  query: string;
  targetDomain: string | null;
  cadence: string;
}

interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface SubscriptionSummary {
  plan: string;
  status: string;
  monthlyCreditQuota: number;
  creditsUsedThisPeriod: number;
  cachedAuditsUsed?: number;
}

interface TesseraDashboardProps {
  initialReport: AuditReportPayload | null;
  initialAccount: SanitizedAccountTelemetry | null;
  initialLogs: SessionTelemetryLog[];
  initialSavedCredits: number;
  userEmail?: string | null;
  isDemoPreview?: boolean;
}

function formatRelativeTime(epochMs: number, referenceNow: number | null): string {
  if (referenceNow === null) return "Logged";
  const diffSec = Math.max(1, Math.floor((referenceNow - epochMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function ProgressRing({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <span
      aria-hidden="true"
      className="inline-block h-[18px] w-[18px] shrink-0 rounded-full p-[3px]"
      style={{
        background: `conic-gradient(${color} ${clamped}%, #2c2c32 0%)`,
      }}
    >
      <span className="block h-full w-full rounded-full bg-[#19191c]" />
    </span>
  );
}

export function TesseraDashboard({
  initialReport,
  initialAccount,
  initialLogs,
  initialSavedCredits,
  userEmail,
  isDemoPreview,
}: TesseraDashboardProps) {
  const baseId = useId();
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const commandQueryRef = useRef<HTMLInputElement | null>(null);

  const wb = useAuditWorkbench({
    initialReport,
    initialAccount,
    initialLogs,
    initialSavedCredits,
  });

  const [activeTab, setActiveTab] = useState<DashboardTab>("summary");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [composerOpen, setComposerOpen] = useState(true);
  const [rightRailOpen, setRightRailOpen] = useState(true);
  const [cloudSection, setCloudSection] = useState<CloudSectionTab>("workspaces");
  const [copiedPatch, setCopiedPatch] = useState(false);
  const [copiedCursorPrompt, setCopiedCursorPrompt] = useState(false);
  const [hydratedNow, setHydratedNow] = useState<number | null>(null);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionSummary | null>(
    null,
  );
  const [keysCount, setKeysCount] = useState(0);

  const loginHref = `/login?next=${encodeURIComponent(pathname || "/dashboard")}`;

  const loadWorkspaceSidebarMeta = useCallback(async () => {
    if (!userEmail) return;
    try {
      const [sessRes, monRes, keysRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/monitors", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
      ]);
      if (sessRes.ok) {
        const s = (await sessRes.json()) as {
          workspaces?: WorkspaceSummary[];
          subscription?: SubscriptionSummary | null;
        };
        setWorkspaces(s.workspaces ?? []);
        setSubscription(s.subscription ?? null);
      }
      if (monRes.ok) {
        const m = (await monRes.json()) as { monitors?: MonitorSummary[] };
        setMonitors(m.monitors ?? []);
      }
      if (keysRes.ok) {
        const k = (await keysRes.json()) as { keys?: Array<{ revokedAt: number | null }> };
        setKeysCount((k.keys ?? []).filter((item) => !item.revokedAt).length);
      }
    } catch {
      // Non-fatal sidebar hydration
    }
  }, [userEmail]);

  useEffect(() => {
    void loadWorkspaceSidebarMeta();
  }, [loadWorkspaceSidebarMeta]);

  useEffect(() => {
    setHydratedNow(Date.now());
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function handleSignOut() {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // best-effort
    }
    router.push("/");
    router.refresh();
  }

  function focusCommandComposer(enableLive = false) {
    setComposerOpen(true);
    setActiveTab("summary");
    if (enableLive) {
      wb.setMode("live");
    }
    requestAnimationFrame(() => {
      commandQueryRef.current?.focus();
      commandQueryRef.current?.select();
    });
  }

  function openCloudSection(section: CloudSectionTab) {
    setCloudSection(section);
    setActiveTab("cloud");
  }

  function switchWorkbenchSubTab(tab: DashboardTab) {
    setActiveTab(tab);
    if (tab === "matrix") wb.setActiveLens("diagnosis");
    else if (tab === "preview") wb.setActiveLens("preview");
    else if (tab === "diff") {
      wb.setActiveLens("diagnosis");
      requestAnimationFrame(() => {
        document
          .getElementById("passage-diff")
          ?.scrollIntoView({ behavior: "auto", block: "start" });
      });
    } else if (tab === "telemetry") {
      wb.setActiveLens("raw");
    }
  }

  async function handleCopyAgentPatch(mode: "sidebar" | "patch" = "patch") {
    if (!wb.report?.passageDiff?.agentPrompt) return;
    try {
      await navigator.clipboard.writeText(wb.report.passageDiff.agentPrompt);
      if (mode === "sidebar") {
        setCopiedCursorPrompt(true);
        setTimeout(() => setCopiedCursorPrompt(false), 1800);
      } else {
        setCopiedPatch(true);
        setTimeout(() => setCopiedPatch(false), 1800);
        switchWorkbenchSubTab("diff");
      }
    } catch {
      if (mode === "patch") switchWorkbenchSubTab("diff");
    }
  }

  function handleExportMarkdown() {
    if (!wb.report) return;
    const blob = new Blob([wb.report.exportedMarkdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zerocite-${wb.report.targetDomain || "audit"}.md`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const report = wb.report;
  const activeScope = report?.auditScope ?? wb.auditScope;
  const targetDomain =
    activeScope === "query"
      ? (report?.topParadoxDomain?.domain ??
        report?.matrix[0]?.domain ??
        "Organic #1")
      : report?.targetDomain || wb.targetDomain || "your-domain.com";
  const competitorDomain =
    activeScope === "compare"
      ? report?.competitorDomain || wb.competitorDomain || ""
      : report?.rivalScorecard?.competitorDomain ||
        report?.topAiWinnerDomain?.domain ||
        "";

  const targetRow =
    (activeScope !== "query"
      ? report?.matrix.find((r) => r.domain === targetDomain)
      : undefined) ??
    report?.topParadoxDomain ??
    report?.matrix[0] ??
    null;
  const winnerRow = report?.topAiWinnerDomain ?? null;

  const targetScore = report?.passageDiff.targetPage?.totalScore ?? 0;
  const simulatedScore = report?.passageDiff.simulatedAfterScore ?? 6;
  const signalPassPct = Math.round((targetScore / 6) * 100);
  const gapSignalsCount = Math.max(0, 6 - targetScore);
  const gapPct = Math.round((gapSignalsCount / 6) * 100);

  const organicRank = targetRow?.organicRank ?? null;
  const aiCitationsCount = targetRow?.aiSurfaceCount ?? 0;
  const rivalAiCount =
    (competitorDomain
      ? report?.matrix.find((r) => r.domain === competitorDomain)?.aiSurfaceCount
      : undefined) ??
    winnerRow?.aiSurfaceCount ??
    0;

  const aiOverviewCited = Boolean(targetRow?.aiOverviewCited);
  const aiModeCited = Boolean(targetRow?.aiModeCited);
  const chatGptCited = Boolean(targetRow?.chatGptMentioned);
  const chatGptMeta = report?.surfacesMeta.find((s) => s.surface === "chatgpt");
  const chatGptUnavailable = Boolean(
    report && !report.chatGptAnswer && chatGptMeta?.status !== "OK",
  );
  const activeAiSurfaceCount = report
    ? Math.max(
        1,
        (report.aiOverviewAnswer || report.preview.aiOverviewRefs.length > 0 ? 1 : 0) +
          (report.aiModeAnswer || report.preview.aiModeRefs.length > 0 ? 1 : 0) +
          (report.chatGptAnswer ? 1 : 0),
      )
    : 3;

  const organicPct = organicRank ? Math.max(20, 110 - organicRank * 10) : 0;
  const aioPct = report ? (aiOverviewCited ? 95 : report.preview.aiOverviewRefs.length ? 30 : 12) : 0;
  const aimPct = report ? (aiModeCited ? 95 : report.preview.aiModeRefs.length ? 28 : 12) : 0;
  const gptPct = report ? (chatGptCited ? 95 : report.preview.chatGptMatches.length ? 25 : 12) : 0;

  const rivalLabel = competitorDomain
    ? competitorDomain.split(".")[0] || "Leader"
    : "Leader";
  const patchedBarLabel =
    winnerRow && winnerRow.domain !== competitorDomain
      ? (winnerRow.domain.split(".")[0] || "Winner").slice(0, 9)
      : "Patched";
  const chartBars = [
    {
      label: (targetDomain.split(".")[0] || (activeScope === "query" ? "Paradox" : "Target")).slice(0, 9),
      initial: (targetDomain[0] || "T").toUpperCase(),
      value: Math.max(18, Math.round((targetScore / 6) * 100)),
      accent: "bg-[#22c55e]",
      ring: "bg-[#22c55e] text-[#052e16]",
      highlight: false,
    },
    {
      label: rivalLabel.slice(0, 9),
      initial: (rivalLabel[0] || "L").toUpperCase(),
      value: Math.max(
        24,
        Math.min(
          92,
          report?.quantitativeMetrics?.rivalCiteScore ??
            (rivalAiCount * 24 + 22),
        ),
      ),
      accent: "bg-[#f97316]",
      ring: "bg-[#c4b5fd] text-[#1e1b4b]",
      highlight: false,
    },
    {
      label: patchedBarLabel,
      initial: (patchedBarLabel[0] || "P").toUpperCase(),
      value: Math.max(76, Math.round((simulatedScore / 6) * 90)),
      accent: "bg-[#3b82f6]",
      ring: "bg-[#bfdbfe] text-[#172554]",
      highlight: true,
      deltaBadge: `+${Math.max(12, Math.round(((simulatedScore - targetScore) / 6) * 100))}%`,
    },
    {
      label: "Forums",
      initial: "F",
      value: Math.max(24, Math.min(68, (report?.forums.length ?? 2) * 18)),
      accent: "bg-[#3f3f46]",
      ring: "bg-[#fed7aa] text-[#431407]",
      highlight: false,
    },
  ];

  // Segment ticks (total 38 bars like Tessera Cycle Capacity bar)
  const totalTicks = 38;
  const blueTicks = Math.max(2, Math.round((targetScore / 6) * totalTicks));
  const orangeTicks = Math.max(
    4,
    Math.min(totalTicks - blueTicks - 4, Math.round(((6 - targetScore) / 6) * 16)),
  );

  const filteredLogs = wb.sessionLogs.filter((log) => {
    if (activityFilter === "cached") return log.cache_hit === 1;
    if (activityFilter === "live") return log.cache_hit === 0;
    return true;
  });

  const displayName = userEmail
    ? userEmail
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "Demo Workspace";
  const handleSlug = userEmail ? `@${userEmail.split("@")[0]}` : "@guest-demo";
  const remainingCredits = wb.account?.remainingCredits ?? 0;
  const requestLimit = wb.account?.requestLimit ?? 50000;
  const creditRatio =
    requestLimit > 0
      ? Math.min(100, Math.max(8, Math.round((remainingCredits / requestLimit) * 100)))
      : 45;

  return (
    <div className="tessera-shell flex min-h-screen flex-col bg-[#0d0d0f] text-[#f4f4f5]">
      {/* Top Global Command Chrome */}
      <header className="no-print sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#0d0d0f]/95 px-3 backdrop-blur sm:px-4">
        {/* Left Brand & Breadcrumb */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#140a05] ring-1 ring-white/15 shadow-[0_0_14px_rgba(255,91,20,0.18)]"
            aria-label="ZeroCite Home"
          >
            <ZeroCiteMark className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold tracking-[-0.02em] text-[#fff6ef]">
              Zero<span className="text-[#ff7a2e]">Cite</span>
            </span>
            <span className="text-[#52525b]">/</span>
            <span className="text-[#a1a1aa]">Dashboard</span>
          </div>
        </div>

        {/* Center Command Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void wb.executeAudit();
          }}
          className="hidden max-w-md flex-1 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#161619] px-3 py-1.5 text-xs focus-within:border-[#3b82f6] sm:flex"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[#71717a]" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={wb.query}
            onChange={(e) => wb.setQuery(e.target.value)}
            placeholder="Search audit query, prompts, domains..."
            aria-label="Search audit query"
            className="w-full bg-transparent text-xs text-[#f4f4f5] placeholder:text-[#71717a] focus:outline-none"
          />
          <kbd className="rounded border border-white/10 bg-[#202024] px-1.5 py-0.5 font-mono text-[10px] text-[#a1a1aa]">
            ⌘K
          </kbd>
        </form>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="hidden items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#161619] px-2.5 py-1.5 text-xs font-medium text-[#d4d4d8] hover:bg-[#202024] md:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => setRightRailOpen((prev) => !prev)}
            aria-expanded={rightRailOpen}
            aria-controls="workspace-right-rail"
            aria-label={
              rightRailOpen ? "Collapse workspace panel" : "Expand workspace panel"
            }
            title={
              rightRailOpen ? "Collapse workspace panel" : "Expand workspace panel"
            }
            className="hidden items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#161619] px-2.5 py-1.5 text-xs font-medium text-[#d4d4d8] transition hover:bg-[#202024] xl:inline-flex"
          >
            {rightRailOpen ? (
              <PanelRightClose className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
            )}
            <span>{rightRailOpen ? "Hide Panel" : "Workspace"}</span>
          </button>
        </div>
      </header>

      {/* Main 4-Zone Work OS Frame */}
      <div className="flex flex-1 overflow-x-clip">
        {/* Column 1: Leftmost Slim Icon Rail */}
        <aside
          aria-label="Primary workspace rail"
          className="no-print hidden w-[52px] shrink-0 flex-col items-center justify-between border-r border-white/[0.08] bg-[#0d0d0f] py-3 md:flex"
        >
          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => switchWorkbenchSubTab("summary")}
              title="Dashboard Summary"
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                activeTab === "summary"
                  ? "bg-[#222226] text-white"
                  : "text-[#71717a] hover:bg-[#19191c] hover:text-[#e4e4e7]"
              }`}
            >
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => openCloudSection("workspaces")}
              title="Workspace Member"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-[#3b82f6] to-[#f97316] text-[10px] font-bold text-white"
            >
              {(displayName[0] || "Z").toUpperCase()}
            </button>

            <div className="my-1 h-px w-5 bg-white/[0.08]" />

            {(
              [
                { tab: "summary", icon: LayoutGrid, label: "Overview" },
                { tab: "matrix", icon: Layers, label: "4-Surface Matrix" },
                { tab: "preview", icon: Eye, label: "SERP & AI Preview" },
                { tab: "diff", icon: FileCode2, label: "6-Signal Diff & Patch" },
                { tab: "telemetry", icon: Terminal, label: "Raw Telemetry" },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.tab;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => switchWorkbenchSubTab(item.tab)}
                  title={item.label}
                  aria-label={item.label}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                    isSelected
                      ? "bg-[#222226] text-white"
                      : "text-[#71717a] hover:bg-[#19191c] hover:text-[#e4e4e7]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => openCloudSection("monitors")}
              title="Scheduled Monitors"
              aria-label="Scheduled Monitors"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717a] hover:bg-[#19191c] hover:text-[#e4e4e7]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openCloudSection("billing")}
              title="Plans & Studio Scraper"
              aria-label="Plans & Studio Scraper"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717a] hover:bg-[#19191c] hover:text-[#e4e4e7]"
            >
              <Rocket className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              href="/"
              title="Back to ZeroCite Home"
              aria-label="Back to ZeroCite Home"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717a] hover:bg-[#19191c] hover:text-[#e4e4e7]"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>

        {/* Column 2: Secondary Structured Sidebar */}
        <aside
          aria-label="Workspace navigation"
          className="no-print hidden w-[228px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#111113] p-3 lg:flex"
        >
          <div className="space-y-4">
            {/* Projects Header + New Audit */}
            <div>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[#e4e4e7]">
                  Workspaces
                </span>
                <button
                  type="button"
                  onClick={() => openCloudSection("workspaces")}
                  aria-label="Open Workspace Settings"
                  className="rounded p-1 text-[#71717a] hover:bg-[#1e1e22] hover:text-white"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => focusCommandComposer()}
                className="flex w-full items-center gap-2 rounded-lg border border-white/[0.09] bg-[#161619] px-3 py-1.5 text-xs font-medium text-[#e4e4e7] transition hover:border-white/20 hover:bg-[#1d1d21]"
              >
                <Plus className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
                <span>New audit run</span>
              </button>
            </div>

            {/* Primary Links */}
            <nav className="space-y-0.5 text-xs">
              <Link
                href="/"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Home</span>
              </Link>
              <button
                type="button"
                onClick={() => openCloudSection("workspaces")}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 ${
                  activeTab === "cloud" && cloudSection === "workspaces"
                    ? "bg-[#222226] font-medium text-white"
                    : "text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Saved Runs</span>
                </span>
                <span className="font-mono text-[10px] text-[#71717a]">
                  {wb.sessionLogs.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => switchWorkbenchSubTab("summary")}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium ${
                  activeTab === "summary"
                    ? "bg-[#222226] text-white"
                    : "text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Your work</span>
                </span>
                <span className="font-mono text-[10px] text-[#a1a1aa]">6</span>
              </button>
              <button
                type="button"
                onClick={() => switchWorkbenchSubTab("diff")}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 ${
                  activeTab === "diff"
                    ? "bg-[#222226] text-white"
                    : "text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Agent Prompts</span>
                </span>
                <span className="font-mono text-[10px] text-[#71717a]">3</span>
              </button>
            </nav>

            {/* WORKSPACE Section */}
            <div>
              <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-semibold tracking-wider text-[#71717a]">
                <span>WORKSPACE</span>
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => openCloudSection("workspaces")}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#d4d4d8] hover:bg-[#19191c]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#a1a1aa]" aria-hidden="true" />
                <span className="truncate">
                  {workspaces[0]?.name ?? "Default Workspace"}
                </span>
              </button>
            </div>

            {/* MODULES Tree */}
            <div>
              <div className="mb-1 flex items-center justify-between px-2 text-[10px] font-semibold tracking-wider text-[#71717a]">
                <span>MODULES</span>
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="flex items-center justify-between rounded-lg px-2 py-1 font-medium text-[#f4f4f5]">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
                    <span>ZeroCite Core</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#71717a]">4</span>
                </div>
                <div className="ml-3 space-y-0.5 border-l border-white/[0.08] pl-2.5">
                  {(
                    [
                      { label: "Overview", tab: "summary" as const, dot: "bg-[#f97316]" },
                      {
                        label: "Citation Matrix",
                        tab: "matrix" as const,
                        dot: "bg-[#22c55e]",
                        badge: String(report?.matrix.length ?? 0),
                      },
                      { label: "SERP Preview", tab: "preview" as const, dot: "bg-[#38bdf8]" },
                      {
                        label: "6-Signal Diff",
                        tab: "diff" as const,
                        dot: "bg-[#a855f7]",
                        badge: `${targetScore}/6`,
                      },
                      { label: "Raw Logs", tab: "telemetry" as const, dot: "bg-[#eab308]" },
                    ] as const
                  ).map((node) => (
                    <button
                      key={node.tab}
                      type="button"
                      onClick={() => switchWorkbenchSubTab(node.tab)}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left ${
                        activeTab === node.tab
                          ? "bg-[#202024] text-white"
                          : "text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`h-1.5 w-1.5 rounded-full ${node.dot}`} />
                        <span>{node.label}</span>
                      </span>
                      {"badge" in node && node.badge && (
                        <span className="font-mono text-[10px] text-[#71717a]">
                          {node.badge}
                        </span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openCloudSection("keys")}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ec4899]" />
                      <span>API Keys</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#71717a]">
                      {keysCount}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* TRY Integrations */}
            <div>
              <div className="mb-1 px-2 text-[10px] font-semibold tracking-wider text-[#71717a]">
                TRY
              </div>
              <div className="space-y-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => void handleCopyAgentPatch("sidebar")}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                >
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copiedCursorPrompt ? "Copied Agent Prompt" : "Copy Cursor Prompt"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCloudSection("billing")}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-[#a1a1aa] hover:bg-[#19191c] hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#f97316]" aria-hidden="true" />
                  <span>Try URL Studio</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Plan Quota Widget (Tessera Bottom-Left Card) */}
          <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#161619] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#f4f4f5]">
                <Zap className="h-3.5 w-3.5 text-[#f59e0b]" aria-hidden="true" />
                <span>{remainingCredits.toLocaleString()} cr</span>
              </span>
              <span className="rounded border border-white/10 bg-[#222226] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#d4d4d8]">
                {subscription?.plan ?? "free"}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#27272a]">
              <div
                className="h-full rounded-full bg-[#3b82f6] transition-all"
                style={{ width: `${creditRatio}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <span className="text-[#71717a]">
                Region · {wb.country.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => openCloudSection("billing")}
                className="font-semibold text-[#e4e4e7] hover:text-white"
              >
                Upgrade
              </button>
            </div>
          </div>
        </aside>

        {/* Column 3: Main Work OS Center Canvas */}
        <main className="min-w-0 flex-1 bg-[#141416] p-4 sm:p-5">
          {/* Page Title Row + Status Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {activeScope === "query" ? (
                <Search className="h-4 w-4 shrink-0 text-[#3b82f6]" aria-hidden="true" />
              ) : activeScope === "single" ? (
                <Globe className="h-4 w-4 shrink-0 text-[#3b82f6]" aria-hidden="true" />
              ) : (
                <Swords className="h-4 w-4 shrink-0 text-[#3b82f6]" aria-hidden="true" />
              )}
              <h1 className="truncate text-sm font-semibold text-[#f4f4f5]">
                {activeScope === "query" ? (
                  <>
                    Discover ·{" "}
                    <span className="text-[#93c5fd]">
                      &ldquo;{report?.query || wb.query}&rdquo;
                    </span>{" "}
                    {competitorDomain && (
                      <span className="font-mono text-xs font-normal text-[#a1a1aa]">
                        · AI Leader: <span className="text-[#fdba74]">{competitorDomain}</span>
                      </span>
                    )}
                  </>
                ) : activeScope === "single" ? (
                  <>
                    Audit ·{" "}
                    <span className="font-mono text-[#93c5fd]">{targetDomain}</span>{" "}
                    {competitorDomain && (
                      <>
                        <span className="text-[#71717a]">vs</span>{" "}
                        <span className="font-mono text-[#fdba74]">{competitorDomain}</span>{" "}
                        <span className="text-[11px] font-normal text-[#71717a]">
                          (Auto AI Leader)
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    Compare ·{" "}
                    <span className="font-mono text-[#93c5fd]">{targetDomain}</span>{" "}
                    <span className="text-[#71717a]">vs</span>{" "}
                    <span className="font-mono text-[#fdba74]">
                      {competitorDomain || "auto"}
                    </span>
                  </>
                )}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="hidden items-center gap-1.5 text-[#71717a] sm:inline-flex">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {report ? `Audit ${report.mode}` : "Ready"} · 0 errors
                </span>
              </span>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#19191c] px-2.5 py-1 font-mono text-[11px]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    wb.account?.configured ? "bg-[#22c55e]" : "bg-[#f59e0b]"
                  }`}
                />
                <span className="text-[#e4e4e7]">
                  {wb.account?.configured ? "Live" : "Demo"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => openCloudSection("workspaces")}
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#19191c] px-2.5 py-1 text-xs font-medium text-[#d4d4d8] hover:bg-[#222226] xl:hidden"
              >
                <Cloud className="h-3.5 w-3.5 text-[#f97316]" aria-hidden="true" />
                <span>Cloud</span>
              </button>
            </div>
          </div>

          {/* Horizontal Tab Strip (Single-row aligned across 1280px+ and 1440px+) */}
          <div
            role="tablist"
            aria-label="Dashboard workspace views"
            className="mt-3 flex flex-nowrap items-center gap-3.5 overflow-x-auto border-b border-white/[0.08] text-xs whitespace-nowrap sm:gap-4"
          >
            {(
              [
                { id: "summary", label: "Summary", icon: LayoutGrid },
                { id: "matrix", label: "4-Surface Matrix", icon: Layers },
                { id: "preview", label: "SERP & AI", icon: Eye },
                { id: "diff", label: "6-Signal Diff", icon: FileCode2 },
                { id: "telemetry", label: "Telemetry", icon: Terminal },
                { id: "benchmark", label: "Benchmark", icon: Activity },
                { id: "cloud", label: "Cloud Hub", icon: Cloud },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchWorkbenchSubTab(tab.id)}
                  className={`tessera-tab inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 font-medium transition ${
                    selected
                      ? "border-[#f4f4f5] text-[#f4f4f5]"
                      : "border-transparent text-[#71717a] hover:text-[#d4d4d8]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Always-Ready Flexible Audit Scope Command Strip (2 Websites / 1 Website / Query Only) */}
          {composerOpen && (
            <section
              aria-label="Choose audit scope and compare websites or query"
              className="mt-4 rounded-xl border border-white/[0.09] bg-[#19191c] p-3.5"
            >
              {/* Scope Selector Row */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Audit mode"
                  className="inline-flex rounded-lg border border-white/10 bg-[#111113] p-0.5 text-[11px]"
                >
                  {(
                    [
                      { id: "compare", label: "2 Websites", icon: Swords },
                      { id: "single", label: "1 Website", icon: Globe },
                      { id: "query", label: "Query Only", icon: Search },
                    ] as const
                  ).map((item) => {
                    const ScopeIcon = item.icon;
                    const active = wb.auditScope === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => wb.switchAuditScope(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                          active
                            ? "bg-[#27272a] font-semibold text-white"
                            : "text-[#a1a1aa] hover:text-white"
                        }`}
                      >
                        <ScopeIcon className="h-3 w-3" aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="text-[11px] text-[#71717a]">
                  {wb.auditScope === "compare"
                    ? "Compare two websites head-to-head across 4 surfaces"
                    : wb.auditScope === "single"
                      ? "Audit one site · auto-benchmarks top AI winner"
                      : "Open query landscape · 0 domains required"}
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void wb.executeAudit();
                }}
                className={`grid grid-cols-1 gap-2.5 ${
                  wb.auditScope === "compare"
                    ? "md:grid-cols-[minmax(0,1fr)_minmax(120px,0.55fr)_36px_minmax(120px,0.55fr)_74px_auto]"
                    : wb.auditScope === "single"
                      ? "md:grid-cols-[minmax(0,1fr)_minmax(180px,0.7fr)_78px_auto]"
                      : "md:grid-cols-[minmax(0,1fr)_84px_auto]"
                }`}
              >
                <div className="min-w-0">
                  <label
                    htmlFor={`${baseId}-query`}
                    className="mb-1 block text-[11px] font-medium text-[#a1a1aa]"
                  >
                    Search Query
                  </label>
                  <input
                    ref={commandQueryRef}
                    id={`${baseId}-query`}
                    type="text"
                    value={wb.query}
                    onChange={(e) => wb.setQuery(e.target.value)}
                    placeholder="e.g. best payment gateway for Indian startups"
                    className="h-9 w-full rounded-lg border border-white/10 bg-[#111113] px-3 text-xs text-white"
                  />
                </div>

                {wb.auditScope !== "query" && (
                  <div className="min-w-0">
                    <label
                      htmlFor={`${baseId}-target`}
                      className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#93c5fd]"
                    >
                      <span>
                        {wb.auditScope === "compare"
                          ? "Website 1 (Target)"
                          : "Website (Target)"}
                      </span>
                    </label>
                    <input
                      id={`${baseId}-target`}
                      type="text"
                      value={wb.targetDomain}
                      onChange={(e) => wb.setTargetDomain(e.target.value)}
                      placeholder="razorpay.com"
                      className="h-9 w-full rounded-lg border border-blue-500/30 bg-[#111113] px-3 font-mono text-xs text-white"
                    />
                  </div>
                )}

                {wb.auditScope === "compare" && (
                  <>
                    <div className="flex items-end justify-center">
                      <button
                        type="button"
                        title="Swap Website 1 and Website 2"
                        aria-label="Swap Target and Rival websites"
                        onClick={() => {
                          const prevTarget = wb.targetDomain;
                          wb.setTargetDomain(wb.competitorDomain);
                          wb.setCompetitorDomain(prevTarget);
                        }}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141416] text-[#a1a1aa] transition hover:border-white/25 hover:text-white"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor={`${baseId}-rival`}
                        className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-[#fdba74]"
                      >
                        <span>Website 2 (Rival)</span>
                      </label>
                      <input
                        id={`${baseId}-rival`}
                        type="text"
                        value={wb.competitorDomain}
                        onChange={(e) => wb.setCompetitorDomain(e.target.value)}
                        placeholder="cashfree.com"
                        className="h-9 w-full rounded-lg border border-amber-500/30 bg-[#111113] px-3 font-mono text-xs text-white"
                      />
                    </div>
                  </>
                )}

                <div className="min-w-0">
                  <label
                    htmlFor={`${baseId}-region`}
                    className="mb-1 block text-[11px] font-medium text-[#a1a1aa]"
                  >
                    Region
                  </label>
                  <div className="relative">
                    <select
                      id={`${baseId}-region`}
                      aria-label="Region"
                      value={wb.country}
                      onChange={(e) =>
                        wb.setCountry(e.target.value as SupportedCountry)
                      }
                      className="h-9 w-full appearance-none rounded-lg border border-white/10 bg-[#111113] pr-8 pl-3 text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                    >
                      <option value="in">IN</option>
                      <option value="us">US</option>
                      <option value="uk">UK</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#a1a1aa]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={wb.loading}
                    className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3b82f6] px-3.5 text-xs font-semibold text-white hover:bg-[#2563eb] disabled:opacity-60 md:w-auto"
                  >
                    {wb.loading ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {wb.auditScope === "compare"
                        ? "Compare"
                        : wb.auditScope === "single"
                          ? "Audit Site"
                          : "Discover"}{" "}
                      (
                      {wb.mode === "live" ||
                      (Boolean(wb.account?.configured) &&
                        !STAGE_PRESETS.some(
                          (p) =>
                            p.query.trim().toLowerCase() ===
                            wb.query.trim().toLowerCase(),
                        ))
                        ? "~37 cr"
                        : "0 cr"}
                      )
                    </span>
                  </button>
                </div>
              </form>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {STAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => wb.selectPreset(preset)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] transition ${
                        wb.query === preset.query
                          ? "border-[#3b82f6] bg-[#3b82f6]/15 text-[#93c5fd]"
                          : "border-white/10 bg-[#111113] text-[#a1a1aa] hover:text-white"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex rounded-lg border border-white/10 bg-[#111113] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => wb.setMode("cached")}
                    className={`rounded-md px-2.5 py-1 ${
                      wb.mode === "cached"
                        ? "bg-[#27272a] font-semibold text-white"
                        : "text-[#71717a]"
                    }`}
                  >
                    Cached (0 cr)
                  </button>
                  <button
                    type="button"
                    onClick={() => wb.setMode("live")}
                    className={`rounded-md px-2.5 py-1 ${
                      wb.mode === "live"
                        ? "bg-[#2563eb] font-semibold text-white"
                        : "text-[#71717a]"
                    }`}
                  >
                    Live Run (~37 cr)
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Error Alert Banner (401 / 402 / 404 recovery) */}
          {wb.errorMsg && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-xs text-rose-200"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{wb.errorMsg}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {wb.errorCode === 402 && (
                  <button
                    type="button"
                    onClick={() => openCloudSection("billing")}
                    className="rounded-lg bg-[#f97316] px-3 py-1.5 font-semibold text-white hover:bg-[#ea580c]"
                  >
                    Upgrade to Pro (₹1,999/mo)
                  </button>
                )}
                {wb.errorCode === 401 && (
                  <Link
                    href={loginHref}
                    className="rounded-lg bg-white px-3 py-1.5 font-semibold text-[#0d0d0f]"
                  >
                    Sign In
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => wb.selectPreset(STAGE_PRESETS[0], "cached")}
                  className="rounded-lg border border-white/15 bg-[#19191c] px-3 py-1.5 text-xs text-white"
                >
                  Load Cached Preset
                </button>
              </div>
            </div>
          )}

          {wb.loading && (
            <div className="tessera-lenses mt-4">
              <AuditLoadingState
                query={wb.query}
                country={wb.country}
                mode={wb.mode}
                auditStage={wb.auditStage}
                activeLens={wb.activeLens}
                previewSurface={wb.previewSurface}
                surfacesMeta={report?.surfacesMeta}
                onCancel={wb.cancelAudit}
              />
            </div>
          )}

          {/* SUMMARY LENS — PIXEL-FAITHFUL TESSERA DASHBOARD */}
          {!wb.loading && activeTab === "summary" && (
            <div className="mt-4 space-y-5">
              {/* Overview Section (3 Equal Cards) */}
              <section aria-labelledby={`${baseId}-overview`}>
                <div className="mb-2.5 flex items-center justify-between">
                  <h2
                    id={`${baseId}-overview`}
                    className="text-xs font-semibold text-[#f4f4f5]"
                  >
                    Overview
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#19191c] px-2.5 py-1 text-[11px] text-[#a1a1aa] hover:text-white"
                  >
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{wb.country.toUpperCase()} · Last audit</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {/* Card 1 */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-[#a1a1aa]">
                        AI citations won
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2563eb] text-white">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold text-[#f4f4f5] tabular-nums">
                      {aiCitationsCount}/{activeAiSurfaceCount}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#22c55e]">
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      <span>
                        +{rivalAiCount}{" "}
                        {activeScope === "compare"
                          ? "rival AI hits benchmarked"
                          : "AI leader hits benchmarked"}
                      </span>
                    </div>
                  </div>

                  {/* Card 2 */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-[#a1a1aa]">
                        Cross-engine overlap
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#dc2626] text-white">
                        <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold text-[#f4f4f5] tabular-nums">
                      {report?.overlapPercent ?? 0}%
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#22c55e]">
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      <span>
                        Organic rank {organicRank ? `#${organicRank}` : "N/A"} tracked
                      </span>
                    </div>
                  </div>

                  {/* Card 3 */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs text-[#a1a1aa]">
                        CiteScore · Passage fit
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#7c3aed] text-white">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 font-mono text-2xl font-semibold text-[#f4f4f5] tabular-nums">
                      {report?.quantitativeMetrics?.targetCiteScore !== null &&
                      report?.quantitativeMetrics?.targetCiteScore !== undefined ? (
                        `${report.quantitativeMetrics.targetCiteScore}/100`
                      ) : report?.quantitativeMetrics?.targetScrapeError ? (
                        <span className="text-base text-amber-300">Unreachable</span>
                      ) : (
                        "0/100"
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#22c55e]">
                      <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {report?.quantitativeMetrics?.targetScrapeError
                          ? `Rival: ${report.quantitativeMetrics.rivalCiteScore ?? report.quantitativeMetrics.winnerCiteScore ?? "—"}/100 · Check TLD`
                          : `${targetScore}/6 signals · +${report?.passageDiff.citeScoreGain ?? 0} simulated`}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Workload Strip (4 Surface Pills with Progress Rings) */}
              <section aria-labelledby={`${baseId}-workload`}>
                <div className="mb-2.5 flex items-center justify-between">
                  <h2
                    id={`${baseId}-workload`}
                    className="text-xs font-semibold text-[#f4f4f5]"
                  >
                    Surface Workload
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717a]">
                    <Cloud className="h-3 w-3" aria-hidden="true" />
                    <span>{report?.surfacesMeta.length ?? 4} endpoints audited</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      title: "Google Organic",
                      sub: organicRank ? `Rank #${organicRank}` : "Unranked",
                      pct: organicPct,
                      color: "#3b82f6",
                      badge: targetDomain.slice(0, 2).toUpperCase(),
                    },
                    {
                      title: "AI Overview",
                      sub: aiOverviewCited ? "Target Cited" : "Skipped",
                      pct: aioPct,
                      color: aiOverviewCited ? "#22c55e" : "#f97316",
                      badge: `${report?.preview.aiOverviewRefs.length ?? 0} refs`,
                    },
                    {
                      title: "AI Mode",
                      sub: aiModeCited ? "Target Cited" : "Omitted",
                      pct: aimPct,
                      color: aiModeCited ? "#22c55e" : "#3b82f6",
                      badge: `${report?.preview.aiModeRefs.length ?? 0} refs`,
                    },
                    {
                      title: "ChatGPT",
                      sub: chatGptCited
                        ? "Direct Mention"
                        : chatGptUnavailable
                          ? "Guest blocked"
                          : "Omitted",
                      pct: chatGptUnavailable ? 0 : gptPct,
                      color: chatGptCited
                        ? "#22c55e"
                        : chatGptUnavailable
                          ? "#71717a"
                          : "#ef4444",
                      badge: chatGptUnavailable
                        ? "Upstream empty"
                        : `${report?.preview.chatGptMatches.length ?? 0} hits`,
                    },
                  ].map((surf) => (
                    <button
                      key={surf.title}
                      type="button"
                      onClick={() => switchWorkbenchSubTab("preview")}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#19191c] px-2.5 py-2.5 text-left transition hover:border-white/20"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProgressRing percent={surf.pct} color={surf.color} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#f4f4f5]">
                            {surf.title}
                          </div>
                          <div className="truncate text-[10.5px] text-[#71717a]">
                            {surf.sub}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/10 bg-[#222226] px-2 py-0.5 font-mono text-[10px] text-[#d4d4d8]">
                        {surf.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Signature Two-Column Charts Row */}
              <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                {/* Left Card: Signal & Credit Capacity (Segment Tick Meter) */}
                <section className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-xs font-semibold text-[#f4f4f5]">
                        Signal capacity
                      </h3>
                      <p className="text-[11px] text-[#71717a]">
                        6-signal audit readiness · Patch ready
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#222226] px-2 py-1 text-[10.5px] text-[#d4d4d8]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>This audit</span>
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#f4f4f5] tabular-nums">
                      {report?.totalEstimatedCredits ?? 0} cr
                    </span>
                    <span className="text-xs text-[#71717a]">
                      Run cost · {signalPassPct}% GEO signals verified
                    </span>
                  </div>

                  {/* 3 Bracket Headers above Multi-Tick Segmented Bar */}
                  <div className="mt-5 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="border-l border-white/15 pl-2">
                      <span className="font-mono font-semibold text-[#f4f4f5]">
                        {signalPassPct}%
                      </span>{" "}
                      <span className="text-[#71717a]">{targetScore}/6 pass</span>
                    </div>
                    <div className="border-l border-white/15 pl-2">
                      <span className="font-mono font-semibold text-[#f4f4f5]">
                        {gapPct}%
                      </span>{" "}
                      <span className="text-[#71717a]">{gapSignalsCount}/6 fix</span>
                    </div>
                    <div className="border-l border-white/15 pl-2">
                      <span className="font-mono font-semibold text-[#f4f4f5]">
                        {report?.peopleAlsoAsk.length ?? 0} PAA
                      </span>{" "}
                      <span className="text-[#71717a]">gaps</span>
                    </div>
                  </div>

                  {/* Multi-Segment Vertical Tick Meter */}
                  <div
                    role="img"
                    aria-label={`${targetScore} of 6 GEO signals passed, ${gapSignalsCount} fixable with patch`}
                    className="mt-3 flex items-center gap-[3px]"
                  >
                    {Array.from({ length: totalTicks }).map((_, idx) => {
                      let colorClass = "bg-[#3f3f46]";
                      if (idx < blueTicks) colorClass = "bg-[#3b82f6]";
                      else if (idx < blueTicks + orangeTicks) colorClass = "bg-[#f97316]";
                      return (
                        <span
                          key={idx}
                          className={`h-6 flex-1 rounded-[2px] ${colorClass}`}
                        />
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[#a1a1aa]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#3b82f6]" />
                      <span>Passed ({targetScore})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#f97316]" />
                      <span>Patchable ({gapSignalsCount})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#71717a]" />
                      <span>Saved ({wb.totalSavedCredits} cr)</span>
                    </span>
                  </div>
                </section>

                {/* Right Card: Hatched Bar Chart (Engine Citation Performance) */}
                <section className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#f4f4f5]">
                        Domain citation strength
                      </h3>
                      <p className="text-[11px] text-[#71717a]">
                        {activeScope === "compare"
                          ? "Target vs Rival vs AI Winner vs Forums"
                          : activeScope === "single"
                            ? "Your Site vs Auto AI Leader vs Patched vs Forums"
                            : "Organic #1 vs AI Leader vs Patched vs Forums"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        switchWorkbenchSubTab("matrix");
                        setTimeout(() => {
                          document
                            .getElementById("rival-shopping")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }, 40);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-white/10 bg-[#222226] px-2.5 py-1 text-[11px] text-[#e4e4e7] hover:bg-[#2c2c32]"
                    >
                      <span>
                        {activeScope === "compare"
                          ? "Rival Battle →"
                          : "AI Leader Battle →"}
                      </span>
                    </button>
                  </div>

                  {/* Hatched Chart Canvas */}
                  <div className="tessera-hatch relative mt-4 rounded-xl border border-white/[0.05] px-3 pt-6 pb-3">
                    {/* Dotted Target Reference Line */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-3 top-[38%] flex items-center justify-end border-t border-dashed border-white/20"
                    >
                      <span className="-mt-4 bg-[#17171a] px-1.5 text-[10px] text-[#71717a]">
                        Target 70%
                      </span>
                    </div>

                    <div className="relative z-10 grid h-40 grid-cols-4 items-end gap-3">
                      {chartBars.map((bar) => (
                        <div
                          key={bar.label}
                          className="flex h-full flex-col items-center justify-end"
                        >
                          {bar.highlight && bar.deltaBadge && (
                            <span className="mb-1.5 rounded-full bg-[#f4f4f5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0d0d0f] shadow">
                              ↑ {bar.deltaBadge}
                            </span>
                          )}
                          <div
                            className={`relative flex w-full items-end rounded-lg p-2 ${bar.accent}`}
                            style={{ height: `${bar.value}%` }}
                          >
                            <span className="font-mono text-[11px] font-semibold text-white/95">
                              {bar.value}%
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${bar.ring}`}
                            >
                              {bar.initial}
                            </span>
                            <span className="truncate text-[11px] text-[#a1a1aa]">
                              {bar.label}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              {/* Recent Activity / API Telemetry Card */}
              <section className="rounded-xl border border-white/[0.07] bg-[#19191c] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-[#f4f4f5]">
                    Recent activity
                  </h2>
                  <div className="flex items-center gap-2 text-[11px]">
                    <div className="inline-flex rounded-lg border border-white/10 bg-[#141416] p-0.5">
                      {(["all", "cached", "live"] as const).map((modeKey) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => setActivityFilter(modeKey)}
                          className={`rounded-md px-2.5 py-0.5 capitalize ${
                            activityFilter === modeKey
                              ? "bg-[#27272a] font-medium text-white"
                              : "text-[#71717a] hover:text-white"
                          }`}
                        >
                          {modeKey}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => switchWorkbenchSubTab("telemetry")}
                      className="text-[#a1a1aa] hover:text-white"
                    >
                      View all
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {filteredLogs.length === 0 && (!report?.surfacesMeta.length || activityFilter === "live") ? (
                    <div className="py-5 text-center text-xs text-[#71717a]">
                      No telemetry logs matching &ldquo;{activityFilter}&rdquo;. Click{" "}
                      <strong className="text-[#d4d4d8]">+ New Audit</strong> to capture a trace.
                    </div>
                  ) : filteredLogs.length === 0 && report ? (
                    report.surfacesMeta.slice(0, 4).map((meta) => (
                      <div
                        key={meta.surface}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                            {meta.endpoint.replace("/google/", "").slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#e4e4e7]">
                              Hydrated <code className="font-mono text-[#f4f4f5]">{meta.endpoint}</code>{" "}
                              <span className="text-[#a1a1aa]">({meta.latencyMs}ms)</span>
                            </div>
                            <div className="text-[11px] text-[#71717a]">
                              Preset snapshot · {targetDomain}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          <span>Cached · 0 cr</span>
                        </span>
                      </div>
                    ))
                  ) : (
                    filteredLogs.slice(0, 6).map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              log.status_code >= 400
                                ? "bg-rose-500/20 text-rose-300"
                                : log.cache_hit === 1
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-blue-500/20 text-blue-300"
                            }`}
                          >
                            {log.endpoint.replace("/google/", "").slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#e4e4e7]">
                              Called <code className="font-mono text-[#f4f4f5]">{log.endpoint}</code>{" "}
                              <span className="text-[#a1a1aa]">
                                ({log.latency_ms}ms)
                              </span>
                            </div>
                            <div className="text-[11px] text-[#71717a]">
                              {formatRelativeTime(log.created_at, hydratedNow)} · ZeroCite Scraper Telemetry
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px] ${
                              log.status_code >= 400
                                ? "bg-rose-500/15 text-rose-300"
                                : log.cache_hit === 1
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-blue-500/15 text-blue-300"
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            <span>
                              {log.status_code >= 400
                                ? `HTTP ${log.status_code}`
                                : log.cache_hit === 1
                                  ? "Cached · 0 cr"
                                  : `Live · ${log.estimated_credits} cr`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => switchWorkbenchSubTab("telemetry")}
                            aria-label="Inspect raw telemetry"
                            className="rounded p-1 text-[#71717a] hover:bg-[#222226] hover:text-white"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* EMBEDDED QUANTITATIVE BENCHMARK LAB VIEW */}
          {!wb.loading && activeTab === "benchmark" && (
            <TesseraBenchmarkView report={report} />
          )}

          {/* EMBEDDED WORKSPACES, KEYS, MONITORS & BILLING VIEW */}
          {!wb.loading && activeTab === "cloud" && (
            <TesseraCloudView
              section={cloudSection}
              onChangeSection={setCloudSection}
              userEmail={userEmail}
              loginHref={loginHref}
              sessionLogs={wb.sessionLogs}
              currentAuditParams={{
                query: wb.query,
                targetDomain: wb.auditScope === "query" ? "" : wb.targetDomain,
                competitorDomain:
                  wb.auditScope === "compare" ? wb.competitorDomain : "",
                country: wb.country,
              }}
              onReloadAuditRun={(run) => {
                const inferredScope =
                  run.targetDomain && run.competitorDomain
                    ? "compare"
                    : run.targetDomain
                      ? "single"
                      : "query";
                wb.setAuditScope(inferredScope);
                wb.setQuery(run.query);
                wb.setTargetDomain(run.targetDomain ?? "");
                wb.setCompetitorDomain(run.competitorDomain ?? "");
                const c = (run.country ?? "in").toLowerCase();
                if (c === "in" || c === "us" || c === "uk") wb.setCountry(c);
                setActiveTab("summary");
                void wb.executeAudit({
                  query: run.query,
                  auditScope: inferredScope,
                  targetDomain: run.targetDomain ?? "",
                  competitorDomain: run.competitorDomain ?? "",
                  country: c === "us" || c === "uk" ? c : "in",
                  mode: "cached",
                });
              }}
              onDataChanged={() => void loadWorkspaceSidebarMeta()}
            />
          )}

          {/* DARK TESSERA-THEMED WORKBENCH LENS VIEWS */}
          {!wb.loading &&
            report &&
            activeTab !== "summary" &&
            activeTab !== "benchmark" &&
            activeTab !== "cloud" && (
              <div className={activeTab === "preview" ? "mt-4" : "tessera-lenses mt-4"}>
                {(activeTab === "matrix" || activeTab === "diff") && (
                  <DiagnosisLens
                    report={report}
                    onJumpToPreview={(surface: PreviewSurface) => {
                      wb.jumpToPreview(surface);
                      setActiveTab("preview");
                    }}
                    onJumpToPatchFix={() => {
                      wb.jumpToPatchFix();
                      setActiveTab("diff");
                    }}
                  />
                )}

                {activeTab === "preview" && (
                  <PreviewLens
                    report={report}
                    surface={wb.previewSurface}
                    onChangeSurface={wb.setPreviewSurface}
                    onJumpToFix={() => {
                      wb.jumpToPatchFix();
                      setActiveTab("diff");
                    }}
                    onRetryAudit={() => {
                      void wb.executeAudit({ forceRefresh: true, mode: "live" });
                    }}
                  />
                )}

                {activeTab === "telemetry" && (
                  <RawTelemetryLens
                    active
                    report={report}
                    sessionLogs={wb.sessionLogs}
                    savedCredits={wb.totalSavedCredits}
                  />
                )}
              </div>
            )}
        </main>

        {/* Column 4: Collapsible Right Profile, Scheduled Monitors & AI Patch Card */}
        <aside
          id="workspace-right-rail"
          aria-label="Workspace profile and monitors"
          aria-hidden={!rightRailOpen}
          className={`no-print hidden shrink-0 overflow-hidden bg-[#111113] transition-[width,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none xl:flex ${
            rightRailOpen
              ? "w-[296px] border-l border-white/[0.08]"
              : "w-0 border-l-0"
          }`}
        >
          <div
            className={`flex h-full w-[296px] shrink-0 flex-col justify-between p-4 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              rightRailOpen
                ? "translate-x-0 opacity-100"
                : "pointer-events-none translate-x-4 opacity-0"
            }`}
          >
          <div className="space-y-4">
            {/* Aurora Banner + Avatar Profile Card */}
            <div>
              <div className="tessera-profile-aurora relative h-24 rounded-xl border border-white/10" />

              <div className="relative z-10 -mt-7 px-1">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#111113] bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] text-lg font-bold text-white shadow">
                  {(displayName[0] || "Z").toUpperCase()}
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-[#f4f4f5]">
                    {displayName}
                  </span>
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#3b82f6]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs">
                  <span className="truncate text-[#71717a]">{handleSlug}</span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                    Online
                  </span>
                </div>

                {/* 3 Quick Action Buttons */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => focusCommandComposer(true)}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-white/[0.09] bg-[#19191c] font-medium text-[#e4e4e7] hover:bg-[#222226]"
                  >
                    <Activity className="h-3 w-3" aria-hidden="true" />
                    <span>Run</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCloudSection("keys")}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-white/[0.09] bg-[#19191c] font-medium text-[#e4e4e7] hover:bg-[#222226]"
                  >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    <span>Keys</span>
                  </button>
                  {isDemoPreview || !userEmail ? (
                    <Link
                      href={loginHref}
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-white/[0.09] bg-[#19191c] font-medium text-[#e4e4e7] hover:bg-[#222226]"
                    >
                      <span>Sign In</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-white/[0.09] bg-[#19191c] font-medium text-[#e4e4e7] hover:bg-[#222226]"
                    >
                      <LogOut className="h-3 w-3" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 2-Box Workspace Stats + Signal Readiness Progress Bar */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-2.5">
                  <div className="text-[10.5px] text-[#71717a]">Plan</div>
                  <div className="mt-0.5 text-xs font-semibold uppercase text-[#f4f4f5]">
                    {subscription?.plan ?? "free"}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-2.5">
                  <div className="text-[10.5px] text-[#71717a]">Region</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-[#f4f4f5]">
                    {wb.country.toUpperCase()} · Live
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#19191c] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#a1a1aa]">Signal readiness</span>
                  <span className="font-mono font-semibold text-[#f4f4f5] tabular-nums">
                    {signalPassPct}%
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#27272a]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#22c55e] via-[#eab308] to-[#3b82f6]"
                      style={{ width: `${Math.max(12, signalPassPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Upcoming / Scheduled Monitors */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#f4f4f5]">
                  Scheduled Monitors
                </h2>
                <button
                  type="button"
                  onClick={() => openCloudSection("monitors")}
                  className="text-[11px] font-medium text-[#a1a1aa] hover:text-white"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-1.5">
                {monitors.length > 0 ? (
                  monitors.slice(0, 3).map((m, idx) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#161619] p-2.5"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                          idx === 0
                            ? "bg-[#2563eb]"
                            : idx === 1
                              ? "bg-[#f97316]"
                              : "bg-[#10b981]"
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-[#f4f4f5]">
                          {m.query}
                        </div>
                        <div className="font-mono text-[10px] text-[#71717a]">
                          {m.cadence} · {m.targetDomain ?? "auto"}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  [
                    {
                      title: "Google AI Overview check",
                      meta: `${report?.preview.aiOverviewRefs.length ?? 0} citations active`,
                      bg: "bg-[#2563eb]",
                    },
                    {
                      title:
                        activeScope === "compare"
                          ? "Competitor rival diff"
                          : "Top AI leader diff",
                      meta: `${competitorDomain || "Auto AI"} · Tracked`,
                      bg: "bg-[#f97316]",
                    },
                    {
                      title: "Supabase cron scheduler",
                      meta: "Daily 03:00 UTC ready",
                      bg: "bg-[#10b981]",
                    },
                  ].map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => openCloudSection("monitors")}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#161619] p-2.5 text-left hover:border-white/15"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${item.bg}`}
                      >
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-[#f4f4f5]">
                          {item.title}
                        </div>
                        <div className="truncate text-[10.5px] text-[#71717a]">
                          {item.meta}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Bottom Dark Aurora AI Patch Summary Card */}
          <div className="tessera-ai-aurora mt-5 rounded-2xl border border-white/10 p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-xs font-semibold text-white">
              Your GEO fix, summarized
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[#d4d4d8]">
              {activeScope === "query"
                ? `Top organic page (${targetDomain}) passed ${targetScore}/6 signals and needs ${gapSignalsCount} structural blocks for ${simulatedScore}/6 citation readiness.`
                : `${targetDomain} passed ${targetScore}/6 signals and needs ${gapSignalsCount} structural blocks for ${simulatedScore}/6 citation readiness.`}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyAgentPatch("patch")}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#0d0d0f] hover:bg-zinc-100"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{copiedPatch ? "Copied Patch!" : "Generate Patch"}</span>
              </button>
              <button
                type="button"
                onClick={() => switchWorkbenchSubTab("diff")}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-white hover:bg-white/10"
              >
                Inspect
              </button>
            </div>
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
