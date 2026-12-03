"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Copy,
  CreditCard,
  FolderGit2,
  Globe,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

export type CloudSectionTab = "workspaces" | "keys" | "monitors" | "billing";

interface WorkspaceItem {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  revokedAt: string | null;
}

interface MonitorItem {
  id: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  cadence: string;
  enabled: boolean;
}

interface AuditRunItem {
  id: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  mode: string;
  totalEstimatedCredits: number;
  createdAt: string;
}

interface BillingOrderItem {
  id: string;
  plan: string;
  amount: number;
  status: string;
  shortUrl: string | null;
  createdAt: string;
}

interface SubscriptionInfo {
  plan: string;
  status: string;
  monthlyCreditQuota: number;
  creditsUsedThisPeriod: number;
  cachedAuditsUsed?: number;
}

interface SessionTelemetrySummary {
  id: number;
  endpoint: string;
  cache_hit: number;
  estimated_credits: number;
  latency_ms: number;
  status_code: number;
}

interface TesseraCloudViewProps {
  section: CloudSectionTab;
  onChangeSection: (section: CloudSectionTab) => void;
  userEmail?: string | null;
  loginHref: string;
  sessionLogs?: SessionTelemetrySummary[];
  currentAuditParams: {
    query: string;
    targetDomain: string;
    competitorDomain: string;
    country: "in" | "us" | "uk";
  };
  onReloadAuditRun?: (run: {
    query: string;
    targetDomain?: string | null;
    competitorDomain?: string | null;
    country?: string;
  }) => void;
  onDataChanged?: () => void;
}

export function TesseraCloudView({
  section,
  onChangeSection,
  userEmail,
  loginHref,
  sessionLogs = [],
  currentAuditParams,
  onReloadAuditRun,
  onDataChanged,
}: TesseraCloudViewProps) {
  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [auditRuns, setAuditRuns] = useState<AuditRunItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [monitors, setMonitors] = useState<MonitorItem[]>([]);
  const [orders, setOrders] = useState<BillingOrderItem[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  const [workspaceName, setWorkspaceName] = useState("");
  const [keyName, setKeyName] = useState("");
  const [issuedPlaintextKey, setIssuedPlaintextKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [monitorCadence, setMonitorCadence] = useState<"daily" | "weekly">("weekly");
  const [studioUrl, setStudioUrl] = useState("https://razorpay.com/pricing");
  const [studioDynamic, setStudioDynamic] = useState(false);
  const [studioMarkdown, setStudioMarkdown] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadCloudData = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const healthRes = await fetch("/api/health", { cache: "no-store" });
      if (healthRes.ok) {
        const healthJson = (await healthRes.json()) as {
          services?: { razorpay?: { configured?: boolean } };
        };
        setRazorpayConfigured(Boolean(healthJson.services?.razorpay?.configured));
      }

      if (!userEmail) return;

      const [sessRes, keysRes, monRes, runsRes, ordersRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
        fetch("/api/monitors", { cache: "no-store" }),
        fetch("/api/audit?limit=12", { cache: "no-store" }),
        fetch("/api/billing/orders", { cache: "no-store" }),
      ]);

      if (sessRes.ok) {
        const sessJson = (await sessRes.json()) as {
          workspaces?: WorkspaceItem[];
          subscription?: SubscriptionInfo | null;
        };
        setWorkspaces(sessJson.workspaces ?? []);
        setSubscription(sessJson.subscription ?? null);
      }
      if (keysRes.ok) {
        const keysJson = (await keysRes.json()) as { keys?: ApiKeyItem[] };
        setApiKeys(keysJson.keys ?? []);
      }
      if (monRes.ok) {
        const monJson = (await monRes.json()) as { monitors?: MonitorItem[] };
        setMonitors(monJson.monitors ?? []);
      }
      if (runsRes.ok) {
        const runsJson = (await runsRes.json()) as { runs?: AuditRunItem[] };
        setAuditRuns(runsJson.runs ?? []);
      }
      if (ordersRes.ok) {
        const ordJson = (await ordersRes.json()) as { orders?: BillingOrderItem[] };
        setOrders(ordJson.orders ?? []);
      }
    } catch {
      setErrorMsg("Failed to fetch Supabase workspace data.");
    } finally {
      setLoadingData(false);
    }
  }, [userEmail]);

  useEffect(() => {
    void loadCloudData();
  }, [loadCloudData]);

  async function handleCreateWorkspace(e: FormEvent) {
    e.preventDefault();
    if (!workspaceName.trim()) return;
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName.trim() }),
      });
      const json = (await res.json()) as { error?: string; workspace?: WorkspaceItem };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to create workspace.");
        return;
      }
      setWorkspaceName("");
      setStatusMsg(`Saved workspace "${json.workspace?.name}" to Supabase.`);
      await loadCloudData();
      onDataChanged?.();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSwitchWorkspace(workspaceId: string) {
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/workspaces", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to switch active workspace.");
        return;
      }
      setStatusMsg("Active workspace switched.");
      await loadCloudData();
      onDataChanged?.();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCreateApiKey(e: FormEvent) {
    e.preventDefault();
    if (!keyName.trim()) return;
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName.trim() }),
      });
      const json = (await res.json()) as {
        error?: string;
        apiKey?: string;
        warning?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to issue API key.");
        return;
      }
      setKeyName("");
      setIssuedPlaintextKey(json.apiKey ?? null);
      setStatusMsg(json.warning ?? "API key issued.");
      await loadCloudData();
      onDataChanged?.();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRevokeKey(id: string) {
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setErrorMsg(json.error ?? "Failed to revoke key.");
        return;
      }
      setStatusMsg("API key revoked.");
      await loadCloudData();
      onDataChanged?.();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleScheduleMonitor() {
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: currentAuditParams.query,
          targetDomain: currentAuditParams.targetDomain || undefined,
          competitorDomain: currentAuditParams.competitorDomain || undefined,
          country: currentAuditParams.country,
          cadence: monitorCadence,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to save monitor.");
        return;
      }
      setStatusMsg(
        `Saved ${monitorCadence} monitor for "${currentAuditParams.query}".`,
      );
      await loadCloudData();
      onDataChanged?.();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleUpgrade(plan: "pro" | "agency") {
    setActionBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/billing/create-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const json = (await res.json()) as { error?: string; shortUrl?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Unable to create Razorpay link.");
        return;
      }
      if (json.shortUrl) {
        window.open(json.shortUrl, "_blank", "noopener,noreferrer");
        setStatusMsg("Opened Razorpay checkout in a new tab.");
      }
      await loadCloudData();
    } finally {
      setActionBusy(false);
    }
  }

  async function handleStudioScrape(e: FormEvent) {
    e.preventDefault();
    if (!studioUrl.trim()) return;
    setActionBusy(true);
    setErrorMsg(null);
    setStudioMarkdown(null);
    try {
      const qs = new URLSearchParams({
        url: studioUrl.trim(),
        dynamic: String(studioDynamic),
      });
      const res = await fetch(`/api/studio/scrape?${qs.toString()}`);
      const json = (await res.json()) as {
        error?: string;
        markdown?: string;
        estimatedCredits?: number;
        cacheHit?: boolean;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Studio scrape failed.");
        return;
      }
      setStudioMarkdown(json.markdown ?? "");
      setStatusMsg(
        `Studio scrape completed (${json.cacheHit ? "0 cr cached" : `${json.estimatedCredits ?? 1} cr`}).`,
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCopyIssuedKey() {
    if (!issuedPlaintextKey) return;
    try {
      await navigator.clipboard.writeText(issuedPlaintextKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      setCopiedKey(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      {/* Inline Sub-Navigation inside Center Canvas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#19191c] p-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "workspaces", label: "Workspaces & Runs", icon: FolderGit2 },
              { id: "keys", label: "API Keys", icon: KeyRound },
              { id: "monitors", label: "Monitors", icon: Bell },
              { id: "billing", label: "Billing & URL Studio", icon: CreditCard },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSection(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#2563eb] text-white"
                    : "text-[#a1a1aa] hover:bg-[#222226] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadCloudData()}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141416] px-2.5 py-1 text-[11px] text-[#a1a1aa] hover:text-white"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>Sync Supabase</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200"
        >
          {statusMsg}
        </div>
      )}

      {!userEmail ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#19191c] p-6 text-center">
            <h2 className="text-sm font-semibold text-[#f4f4f5]">
              Sign in to persist Workspaces, API Keys, Monitors &amp; URL Studio
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[#a1a1aa]">
              Authenticated sessions automatically save every audit to Supabase Postgres, issue{" "}
              <code className="font-mono text-[#d4d4d8]">zc_live_*</code> SDK keys, unlock the URL Studio scraper, and schedule recurring monitors.
            </p>
            <Link
              href={loginHref}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#f4f4f5] px-4 py-2 text-xs font-semibold text-[#0d0d0f] hover:bg-white"
            >
              <span>Sign In to Cloud Workspace →</span>
            </Link>
          </div>

          {section === "workspaces" && sessionLogs.length > 0 && (
            <div className="rounded-xl border border-white/[0.08] bg-[#19191c] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#f4f4f5]">
                  Recent Audit Endpoint Telemetry ({sessionLogs.length})
                </h3>
                <span className="font-mono text-[10px] text-[#71717a]">
                  Session trace · Sign in to save Postgres runs
                </span>
              </div>
              <div className="divide-y divide-white/[0.06] text-xs">
                {sessionLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0 font-mono text-[#e4e4e7]">
                      {log.endpoint}{" "}
                      <span className="text-[#71717a]">({log.latency_ms}ms)</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        log.status_code >= 400
                          ? "bg-rose-500/15 text-rose-300"
                          : log.cache_hit === 1
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-blue-500/15 text-blue-300"
                      }`}
                    >
                      {log.status_code >= 400
                        ? `HTTP ${log.status_code}`
                        : log.cache_hit === 1
                          ? "Cached · 0 cr"
                          : `Live · ${log.estimated_credits} cr`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : loadingData ? (
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#19191c] p-6 text-xs text-[#a1a1aa]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading Supabase workspace tables…</span>
        </div>
      ) : (
        <>
          {section === "workspaces" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 xl:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-[#f4f4f5]">
                    Workspaces ({workspaces.length})
                  </h2>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-indigo-300">
                    {subscription?.plan ?? "free"} ·{" "}
                    {Math.max(
                      0,
                      (subscription?.monthlyCreditQuota ?? 0) -
                        (subscription?.creditsUsedThisPeriod ?? 0),
                    )}{" "}
                    cr
                  </span>
                </div>

                <div className="space-y-2">
                  {workspaces.map((ws) => (
                    <div
                      key={ws.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#141416] px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#f4f4f5]">{ws.name}</div>
                        <div className="font-mono text-[10.5px] text-[#71717a]">{ws.slug}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#222226] px-2 py-0.5 font-mono text-[10px] uppercase text-[#a1a1aa]">
                          {ws.role}
                        </span>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleSwitchWorkspace(ws.id)}
                          className="rounded border border-white/10 bg-[#222226] px-2 py-0.5 text-[10px] font-medium text-[#d4d4d8] hover:bg-[#2c2c32] disabled:opacity-50"
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleCreateWorkspace} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="New workspace name"
                    className="h-9 flex-1 rounded-lg border border-white/10 bg-[#111113] px-3 text-xs text-white placeholder:text-[#71717a]"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Create</span>
                  </button>
                </form>
              </div>

              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 xl:col-span-7">
                <h2 className="text-xs font-semibold text-[#f4f4f5]">
                  Saved Supabase Audit Runs ({auditRuns.length})
                </h2>
                {auditRuns.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/10 p-4 text-xs text-[#71717a]">
                    Run an audit with the composer to persist records to Postgres <code className="font-mono">audit_runs</code>.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {auditRuns.map((run) => (
                      <div
                        key={run.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#f4f4f5]">{run.query}</div>
                          <div className="font-mono text-[10.5px] text-[#71717a]">
                            {run.targetDomain ?? "any"} vs {run.competitorDomain ?? "auto"} · {run.country.toUpperCase()} · {run.mode}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[#a1a1aa]">
                            {run.totalEstimatedCredits} cr
                          </span>
                          {onReloadAuditRun && (
                            <button
                              type="button"
                              onClick={() => onReloadAuditRun(run)}
                              className="rounded-md border border-white/10 bg-[#222226] px-2.5 py-1 text-[11px] font-medium text-[#f4f4f5] hover:bg-[#2c2c32]"
                            >
                              Load
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === "keys" && (
            <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 text-xs">
              <form onSubmit={handleCreateApiKey} className="flex gap-2">
                <input
                  type="text"
                  required
                  minLength={2}
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="Key label (e.g. Cursor MCP / CI)"
                  className="h-9 flex-1 rounded-lg border border-white/10 bg-[#111113] px-3 text-xs text-white placeholder:text-[#71717a]"
                />
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Issue zc_live Key</span>
                </button>
              </form>

              {issuedPlaintextKey && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/40 p-3">
                  <div className="font-semibold text-amber-200">
                    Copy this secret key now (stored hashed in Postgres):
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 truncate rounded border border-amber-500/30 bg-[#111113] px-2.5 py-1.5 font-mono text-[11px] text-amber-100">
                      {issuedPlaintextKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyIssuedKey()}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 font-semibold text-[#0d0d0f]"
                    >
                      {copiedKey ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedKey ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {apiKeys.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/10 p-4 text-[#71717a]">
                    No workspace API keys issued yet.
                  </p>
                ) : (
                  apiKeys.map((k) => (
                    <div
                      key={k.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#141416] px-3 py-2"
                    >
                      <div>
                        <div className="font-semibold text-[#f4f4f5]">{k.name}</div>
                        <div className="font-mono text-[11px] text-[#71717a]">
                          {k.keyPrefix}•••••••• {k.revokedAt ? "· Revoked" : "· Active"}
                        </div>
                      </div>
                      {!k.revokedAt && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleRevokeKey(k.id)}
                          className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-950/30 px-2.5 py-1 font-medium text-rose-300 hover:bg-rose-950/60"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === "monitors" && (
            <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 text-xs">
              <div className="rounded-xl border border-white/[0.07] bg-[#141416] p-4">
                <h2 className="font-semibold text-[#f4f4f5]">
                  Schedule Monitor for Active Query
                </h2>
                <p className="mt-1 font-mono text-[11px] text-[#a1a1aa]">
                  &ldquo;{currentAuditParams.query}&rdquo; ({currentAuditParams.targetDomain} vs{" "}
                  {currentAuditParams.competitorDomain || "auto"})
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <select
                    aria-label="Monitor cadence"
                    value={monitorCadence}
                    onChange={(e) =>
                      setMonitorCadence(e.target.value as "daily" | "weekly")
                    }
                    className="h-9 rounded-lg border border-white/10 bg-[#111113] px-2.5 text-xs text-white"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="daily">Daily</option>
                  </select>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleScheduleMonitor()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Monitor</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-semibold text-[#f4f4f5]">
                  Active Monitors ({monitors.length})
                </h2>
                {monitors.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/10 p-4 text-[#71717a]">
                    No recurring citation monitors scheduled yet.
                  </p>
                ) : (
                  monitors.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#141416] px-3 py-2"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-medium text-[#f4f4f5]">{m.query}</div>
                        <div className="font-mono text-[10.5px] text-[#71717a]">
                          {m.targetDomain ?? "auto"} vs {m.competitorDomain ?? "auto"} · {m.country.toUpperCase()}
                        </div>
                      </div>
                      <span className="shrink-0 rounded bg-[#222226] px-2 py-0.5 font-mono text-[10px] uppercase text-[#a1a1aa]">
                        {m.cadence}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === "billing" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 text-xs xl:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-[#f4f4f5]">Razorpay Subscriptions</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      razorpayConfigured
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {razorpayConfigured ? "Razorpay Connected" : "Keys Pending (.env.local)"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.07] bg-[#141416] p-3">
                    <div className="font-semibold text-[#f4f4f5]">Pro · ₹1,999/mo</div>
                    <div className="mt-0.5 text-[11px] text-[#a1a1aa]">
                      2,000 Scrapingdog credits (~54 live audits)
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleUpgrade("pro")}
                      className="mt-3 w-full rounded-lg bg-[#2563eb] py-1.5 font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      Upgrade to Pro
                    </button>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-[#141416] p-3">
                    <div className="font-semibold text-[#f4f4f5]">Agency · ₹7,999/mo</div>
                    <div className="mt-0.5 text-[11px] text-[#a1a1aa]">
                      10,000 credits (~270 live audits) + teams
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleUpgrade("agency")}
                      className="mt-3 w-full rounded-lg border border-white/15 bg-[#222226] py-1.5 font-semibold text-white hover:bg-[#2c2c32] disabled:opacity-50"
                    >
                      Upgrade to Agency
                    </button>
                  </div>
                </div>

                {orders.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/[0.07] pt-3">
                    <div className="font-semibold text-[#f4f4f5]">Order History</div>
                    {orders.map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between font-mono text-[11px] text-[#a1a1aa]"
                      >
                        <span>
                          {o.plan.toUpperCase()} · ₹{(o.amount / 100).toLocaleString()}
                        </span>
                        <span className="uppercase">{o.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#19191c] p-4 text-xs xl:col-span-6">
                <div className="flex items-center gap-1.5 font-semibold text-[#f4f4f5]">
                  <Globe className="h-3.5 w-3.5 text-[#3b82f6]" aria-hidden="true" />
                  <span>Scrapingdog Studio URL Inspector</span>
                </div>
                <form onSubmit={handleStudioScrape} className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      value={studioUrl}
                      onChange={(e) => setStudioUrl(e.target.value)}
                      placeholder="https://example.com/pricing"
                      className="h-9 flex-1 rounded-lg border border-white/10 bg-[#111113] px-3 font-mono text-[11px] text-white"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="h-9 rounded-lg bg-[#2563eb] px-3 font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      Scrape
                    </button>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#a1a1aa]">
                    <input
                      type="checkbox"
                      checked={studioDynamic}
                      onChange={(e) => setStudioDynamic(e.target.checked)}
                    />
                    <span>Headless JS browser (`dynamic=true`, 5 cr)</span>
                  </label>
                </form>
                {studioMarkdown !== null && (
                  <pre className="max-h-52 overflow-auto rounded-lg border border-white/10 bg-[#111113] p-3 font-mono text-[11px] text-[#d4d4d8]">
                    {studioMarkdown.slice(0, 2000) || "(Empty response)"}
                  </pre>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
