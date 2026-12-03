"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  RiBellLine,
  RiDownload2Line,
  RiFileCodeLine,
  RiHome5Line,
  RiLogoutBoxRLine,
  RiMenuLine,
  RiPlayFill,
  RiSideBarLine,
  RiTableLine,
  RiTerminalBoxLine,
} from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import {
  Drawer,
  DrawerBody,
  DrawerHeader,
} from "@/components/base/drawer/drawer";
import { Meter } from "@/components/base/meter/meter";
import { ProgressBar } from "@/components/base/progress/progress";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "@/components/base/tabs/tabs";
import { ZeroCiteMark } from "@/components/ui/zerocite-mark";
import {
  STAGE_PRESETS,
  useAuditWorkbench,
  type PreviewSurface,
  type SessionTelemetryLog,
} from "@/hooks/use-audit-workbench";
import type { AuditReportPayload } from "@/lib/geo/types";
import type { SanitizedAccountTelemetry } from "@/lib/scrapingdog/types";
import { AuditLoadingState } from "../audit/audit-loading-state";
import { DiagnosisLens } from "../audit/diagnosis-lens";
import { PreviewLens } from "../audit/preview-lens";
import { RawTelemetryLens } from "../audit/raw-telemetry-lens";
import { AeoAnswerBoxCard, CitationDiffHistoryCard } from "./aeo-diff-cards";
import { BoardAuditModal } from "./board-audit-modal";
import { BoardMatrixTable } from "./board-matrix-table";
import { BoardMcpWorkspaceView } from "./board-mcp-workspace-view";
import { BoardMonitorsDiffView } from "./board-monitors-diff-view";
import { BoardOverviewPanel } from "./board-overview-panel";

type DashboardSection =
  | "overview"
  | "matrix_preview"
  | "fix_patch"
  | "monitors_diffs"
  | "mcp_workspace";

interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface TesseraDashboardProps {
  initialReport: AuditReportPayload | null;
  initialAccount: SanitizedAccountTelemetry | null;
  initialLogs: SessionTelemetryLog[];
  initialSavedCredits: number;
  userEmail?: string | null;
  isDemoPreview?: boolean;
}

const SECTION_LABELS: Record<DashboardSection, string> = {
  overview: "Overview",
  matrix_preview: "Matrix & Preview",
  fix_patch: "Fix & Patch",
  monitors_diffs: "Monitors & Diffs",
  mcp_workspace: "MCP & Workspace",
};

export function TesseraDashboard({
  initialReport,
  initialAccount,
  initialLogs,
  initialSavedCredits,
  userEmail = null,
  isDemoPreview = false,
}: TesseraDashboardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const wb = useAuditWorkbench({
    initialReport,
    initialAccount,
    initialLogs,
    initialSavedCredits,
  });

  const handleSwapDomains = useCallback(() => {
    const prevTarget = wb.targetDomain;
    wb.setTargetDomain(wb.competitorDomain);
    wb.setCompetitorDomain(prevTarget);
  }, [wb]);

  const [activeSection, setActiveSection] = useState<DashboardSection>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("");
  const [monitorCount, setMonitorCount] = useState<number>(0);

  const isAuthenticated = Boolean(userEmail);
  const report = wb.report;

  const loadWorkspaceMeta = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      setMonitorCount(0);
      return;
    }
    try {
      const [wsRes, monRes] = await Promise.all([
        fetch("/api/workspaces"),
        fetch("/api/monitors"),
      ]);
      if (wsRes.ok) {
        const wsJson = (await wsRes.json()) as {
          workspaces?: WorkspaceSummary[];
          activeWorkspaceId?: string | null;
        };
        setWorkspaces(wsJson.workspaces ?? []);
        if (wsJson.activeWorkspaceId) {
          setActiveWorkspaceId(wsJson.activeWorkspaceId);
        } else if (wsJson.workspaces?.[0]?.id) {
          setActiveWorkspaceId(wsJson.workspaces[0].id);
        }
      }
      if (monRes.ok) {
        const monJson = (await monRes.json()) as { monitors?: unknown[] };
        setMonitorCount(monJson.monitors?.length ?? 0);
      }
    } catch {
      // Non-blocking sidebar metadata fetch
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadWorkspaceMeta();
  }, [loadWorkspaceMeta]);

  async function handleWorkspaceSwitch(workspaceId: string) {
    setActiveWorkspaceId(workspaceId);
    await fetch("/api/workspaces", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    void loadWorkspaceMeta();
  }

  async function handleSignOut() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  function handleExportMarkdown() {
    if (!report?.exportedMarkdown) return;
    const blob = new Blob([report.exportedMarkdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zerocite-${report.auditId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const targetDomain = (
    report?.targetDomain ||
    wb.targetDomain ||
    report?.topParadoxDomain?.domain ||
    "target.com"
  ).trim();
  const targetMatrixRow = report?.matrix.find(
    (m) => m.domain.toLowerCase() === targetDomain.toLowerCase(),
  );
  const organicRank = targetMatrixRow?.organicRank ?? null;
  const aiOverviewCited = Boolean(targetMatrixRow?.aiOverviewCited);
  const aiModeCited = Boolean(targetMatrixRow?.aiModeCited);
  const chatGptCited = Boolean(targetMatrixRow?.chatGptMentioned);
  const aiCitationsCount = targetMatrixRow?.aiSurfaceCount ?? 0;
  const rivalAiCount = report?.rivalScorecard?.competitorAiHits ?? 0;
  const targetScore = report?.passageDiff.targetPage?.totalScore ?? 0;
  const activeScope = report?.auditScope ?? wb.auditScope;

  const chatGptMeta = report?.surfacesMeta.find((s) => s.surface === "chatgpt");
  const chatGptUnavailable = Boolean(
    chatGptMeta &&
      chatGptMeta.status === "OK" &&
      !report?.chatGptAnswer?.trim(),
  );
  const activeAiSurfaceCount = chatGptUnavailable ? 2 : 3;

  const remainingCredits = wb.account?.remainingCredits ?? 0;
  const requestLimit = wb.account?.requestLimit ?? 50_000;
  const usedCredits = Math.max(0, requestLimit - remainingCredits);
  const activeWorkspaceName =
    workspaces.find((w) => w.id === activeWorkspaceId)?.name ??
    (isAuthenticated ? "Workspace" : "Demo Workspace");

  const navItems: Array<{
    id: DashboardSection;
    label: string;
    icon: typeof RiHome5Line;
    count?: number;
  }> = [
    { id: "overview", label: "Overview", icon: RiHome5Line },
    {
      id: "matrix_preview",
      label: "Matrix & Preview",
      icon: RiTableLine,
      count: report?.matrix.length ?? 0,
    },
    { id: "fix_patch", label: "Fix & Patch", icon: RiFileCodeLine },
    {
      id: "monitors_diffs",
      label: "Monitors & Diffs",
      icon: RiBellLine,
      count: monitorCount,
    },
    { id: "mcp_workspace", label: "MCP & Workspace", icon: RiTerminalBoxLine },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4 p-3">
      <div className="space-y-4">
        {/* Brand + Collapse */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link href="/" className="flex items-center gap-2">
            <ZeroCiteMark className="h-6 w-6 shrink-0" />
            {!sidebarCollapsed && (
              <span className="text-body-medium font-semibold text-text-primary">
                ZeroCite
              </span>
            )}
          </Link>
          <IconButton
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            icon={RiSideBarLine}
            size="small"
            className="hidden lg:inline-flex"
            onClick={() => setSidebarCollapsed((p) => !p)}
          />
        </div>

        {/* Workspace Switcher / Sign In */}
        {!sidebarCollapsed && (
          <div>
            {isAuthenticated && workspaces.length > 0 ? (
              <Select
                aria-label="Active workspace"
                selectedKey={activeWorkspaceId}
                onSelectionChange={(k) => void handleWorkspaceSwitch(String(k))}
              >
                {workspaces.map((ws) => (
                  <SelectItem key={ws.id} id={ws.id} textValue={ws.name}>
                    {ws.name}
                  </SelectItem>
                ))}
              </Select>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(pathname || "/dashboard")}`}
                className="block"
              >
                <Button variant="secondary" size="small" className="w-full justify-center">
                  Sign In to Workspace
                </Button>
              </Link>
            )}
          </div>
        )}

        {/* Primary 5-Item Navigation */}
        <nav aria-label="Dashboard sections" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-body-medium transition ${
                  selected
                    ? "bg-background-primary-default text-text-primary shadow-card"
                    : "text-text-secondary hover:bg-background-tertiary-default hover:text-text-primary"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!sidebarCollapsed && (
                    <span className="truncate">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && item.count !== undefined && (
                  <Counter>{item.count}</Counter>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Quota + ThemeToggle + User */}
      <div className="space-y-3 pt-2">
        {!sidebarCollapsed && (
          <Meter
            label="Credits"
            value={usedCredits}
            maxValue={Math.max(1, requestLimit)}
            valueLabel={`${remainingCredits.toLocaleString()} left`}
            size="sm"
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <ThemeToggle />
          {!sidebarCollapsed && isAuthenticated && (
            <Button
              variant="ghost"
              size="xs"
              leadingIcon={RiLogoutBoxRLine}
              onClick={() => void handleSignOut()}
            >
              Sign out
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background-full text-text-primary">
      {/* Single Floating BoardUI Sidebar (Desktop) */}
      <aside
        className={`no-print hidden shrink-0 p-3 transition-all duration-200 lg:block ${
          sidebarCollapsed ? "w-[76px]" : "w-[268px]"
        }`}
      >
        <div className="sticky top-3 h-[calc(100vh-1.5rem)] rounded-2xl border border-border-primary-default bg-background-secondary-default shadow-card">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      <Drawer
        isOpen={mobileNavOpen}
        onOpenChange={setMobileNavOpen}
        placement="start"
        size="sm"
      >
        <DrawerHeader title="ZeroCite" />
        <DrawerBody className="p-0">{sidebarContent}</DrawerBody>
      </Drawer>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Top Header */}
        <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-border-primary-default bg-background-full/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5">
            <IconButton
              aria-label="Open navigation"
              icon={RiMenuLine}
              size="small"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
            />
            <h1 className="text-body-medium font-semibold text-text-primary">
              {SECTION_LABELS[activeSection]}
            </h1>
            <Chip
              variant="caption"
              color={
                wb.mode === "live"
                  ? "orange"
                  : isDemoPreview
                    ? "yellow"
                    : "neutral"
              }
            >
              {wb.mode === "live" ? "Live" : isDemoPreview ? "Demo" : "Cached"}
            </Chip>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void wb.executeAudit();
              }}
              className="hidden w-full max-w-sm sm:block"
            >
              <SearchField
                aria-label="Search audit query"
                placeholder="Audit query..."
                value={wb.query}
                onChange={wb.setQuery}
              />
            </form>

            <Button
              variant="primary"
              size="small"
              leadingIcon={RiPlayFill}
              onClick={() => setAuditModalOpen(true)}
            >
              New Audit
            </Button>

            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={handleExportMarkdown}
              disabled={!report?.exportedMarkdown}
            >
              Export
            </Button>
          </div>
        </header>

        {/* Main Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-6">
          {wb.errorMsg && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-status-rose-background bg-status-rose-background/40 px-4 py-3 text-body-regular text-status-rose-text">
              <span>{wb.errorMsg}</span>
              <Chip variant="caption" color="rose">
                Error
              </Chip>
            </div>
          )}

          {wb.loading && (
            <div className="space-y-4">
              <AgentThinking
                variant="wave"
                label="Auditing Google Search (AEO), AI Overview, AI Mode & ChatGPT..."
                tone="accent"
                showTimer
              />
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

          {!wb.loading && activeSection === "overview" && (
            <div className="space-y-5">
              <BoardOverviewPanel
                report={report}
                aiCitationsCount={aiCitationsCount}
                activeAiSurfaceCount={activeAiSurfaceCount}
                rivalAiCount={rivalAiCount}
                organicRank={organicRank}
                targetScore={targetScore}
                activeScope={activeScope}
              />

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <AeoAnswerBoxCard report={report} />
                <CitationDiffHistoryCard report={report} />
              </div>

              {/* 4-Surface Progress Breakdown */}
              <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-body-medium font-semibold text-text-primary">
                    4-Surface Citation Status
                  </h2>
                  <span className="text-caption-1-regular text-text-secondary">
                    {report?.query || wb.query}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2 rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-body-medium text-text-primary">
                        Google Organic
                      </span>
                      <Chip variant="caption" color={organicRank ? "blue" : "neutral"}>
                        {organicRank ? `#${organicRank}` : "Unranked"}
                      </Chip>
                    </div>
                    <ProgressBar
                      aria-label="Google Organic score"
                      value={organicRank ? Math.max(20, 110 - organicRank * 10) : 0}
                    />
                  </div>

                  <div className="space-y-2 rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-body-medium text-text-primary">
                        AI Overview
                      </span>
                      <Chip
                        variant="caption"
                        color={aiOverviewCited ? "lime" : "orange"}
                      >
                        {aiOverviewCited ? "Cited" : "Skipped"}
                      </Chip>
                    </div>
                    <ProgressBar
                      aria-label="AI Overview citation"
                      value={aiOverviewCited ? 100 : 12}
                    />
                  </div>

                  <div className="space-y-2 rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-body-medium text-text-primary">
                        AI Mode
                      </span>
                      <Chip
                        variant="caption"
                        color={aiModeCited ? "lime" : "neutral"}
                      >
                        {aiModeCited ? "Cited" : "Omitted"}
                      </Chip>
                    </div>
                    <ProgressBar
                      aria-label="AI Mode citation"
                      value={aiModeCited ? 100 : 12}
                    />
                  </div>

                  <div className="space-y-2 rounded-lg border border-border-primary-default bg-background-secondary-default p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-body-medium text-text-primary">
                        ChatGPT
                      </span>
                      <Chip
                        variant="caption"
                        color={
                          chatGptCited
                            ? "lime"
                            : chatGptUnavailable
                              ? "neutral"
                              : "rose"
                        }
                      >
                        {chatGptCited
                          ? "Mentioned"
                          : chatGptUnavailable
                            ? "Blocked"
                            : "Omitted"}
                      </Chip>
                    </div>
                    <ProgressBar
                      aria-label="ChatGPT citation"
                      value={chatGptCited ? 100 : chatGptUnavailable ? 0 : 10}
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {!wb.loading && activeSection === "matrix_preview" && report && (
            <Tabs defaultSelectedKey="matrix">
              <TabList aria-label="Matrix and Preview views">
                <Tab id="matrix">Citation Matrix</Tab>
                <Tab id="preview">Surface Preview</Tab>
              </TabList>
              <TabPanel id="matrix">
                <BoardMatrixTable
                  rows={report.matrix}
                  targetDomain={report.targetDomain}
                />
              </TabPanel>
              <TabPanel id="preview">
                <PreviewLens
                  report={report}
                  surface={wb.previewSurface}
                  onChangeSurface={(s: PreviewSurface) => wb.setPreviewSurface(s)}
                  onJumpToFix={() => setActiveSection("fix_patch")}
                />
              </TabPanel>
            </Tabs>
          )}

          {!wb.loading && activeSection === "fix_patch" && report && (
            <Tabs defaultSelectedKey="patch">
              <TabList aria-label="Fix and Telemetry views">
                <Tab id="patch">6-Signal Diagnosis &amp; Patch</Tab>
                <Tab id="telemetry">Raw Telemetry</Tab>
              </TabList>
              <TabPanel id="patch">
                <DiagnosisLens
                  report={report}
                  onJumpToPreview={(surface: PreviewSurface) => {
                    wb.jumpToPreview(surface);
                    setActiveSection("matrix_preview");
                  }}
                  onJumpToPatchFix={() => {
                    wb.jumpToPatchFix();
                  }}
                />
              </TabPanel>
              <TabPanel id="telemetry">
                <RawTelemetryLens
                  active
                  report={report}
                  sessionLogs={wb.sessionLogs}
                  savedCredits={wb.totalSavedCredits}
                />
              </TabPanel>
            </Tabs>
          )}

          {!wb.loading && activeSection === "monitors_diffs" && (
            <BoardMonitorsDiffView
              report={report}
              isAuthenticated={isAuthenticated}
              onSelectRun={() => {
                setActiveSection("overview");
              }}
            />
          )}

          {!wb.loading && activeSection === "mcp_workspace" && (
            <BoardMcpWorkspaceView
              report={report}
              isAuthenticated={isAuthenticated}
              remainingCredits={remainingCredits}
              requestLimit={requestLimit}
              activeWorkspaceName={activeWorkspaceName}
              onDataChanged={() => void loadWorkspaceMeta()}
            />
          )}
        </main>
      </div>

      {/* BoardUI Audit Composer Modal */}
      <BoardAuditModal
        isOpen={auditModalOpen}
        onOpenChange={setAuditModalOpen}
        query={wb.query}
        onQueryChange={wb.setQuery}
        auditScope={wb.auditScope}
        onScopeChange={wb.setAuditScope}
        targetDomain={wb.targetDomain}
        onTargetDomainChange={wb.setTargetDomain}
        competitorDomain={wb.competitorDomain}
        onCompetitorDomainChange={wb.setCompetitorDomain}
        country={wb.country}
        onCountryChange={wb.setCountry}
        mode={wb.mode}
        onModeChange={wb.setMode}
        onSwapDomains={handleSwapDomains}
        onRunAudit={() => void wb.executeAudit()}
        onLoadPreset={(id) => {
          const preset = STAGE_PRESETS.find((p) => p.id === id);
          if (preset) void wb.selectPreset(preset);
        }}
      />
    </div>
  );
}
