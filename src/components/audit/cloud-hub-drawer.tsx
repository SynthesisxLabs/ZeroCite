"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Cloud,
  Copy,
  CreditCard,
  FolderGit2,
  Globe,
  KeyRound,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

export type CloudHubTab = "workspaces" | "keys" | "monitors" | "billing";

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
  createdAt: number;
  revokedAt: number | null;
}

interface MonitorItem {
  id: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  cadence: string;
  active: boolean;
}

interface AuditRunItem {
  id: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  mode: string;
  totalEstimatedCredits: number;
  createdAt: number;
}

interface BillingOrderItem {
  id: string;
  plan: string;
  amountPaise: number;
  status: string;
  shortUrl: string | null;
  createdAt: number;
}

interface SubscriptionInfo {
  plan: string;
  status: string;
  creditBalance: number;
  cachedUsed?: number;
}

interface CloudHubDrawerProps {
  open: boolean;
  activeTab: CloudHubTab;
  onChangeTab: (tab: CloudHubTab) => void;
  onClose: () => void;
  userEmail?: string | null;
  loginHref: string;
  currentAuditParams: {
    query: string;
    targetDomain: string;
    competitorDomain: string;
    country: "in" | "us" | "uk";
  };
}

export function CloudHubDrawer({
  open,
  activeTab,
  onChangeTab,
  onClose,
  userEmail,
  loginHref,
  currentAuditParams,
}: CloudHubDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [auditRuns, setAuditRuns] = useState<AuditRunItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [monitors, setMonitors] = useState<MonitorItem[]>([]);
  const [orders, setOrders] = useState<BillingOrderItem[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean>(false);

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

      if (!userEmail) {
        return;
      }

      const [sessRes, keysRes, monRes, runsRes, ordersRes] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/keys", { cache: "no-store" }),
        fetch("/api/monitors", { cache: "no-store" }),
        fetch("/api/audit?limit=8", { cache: "no-store" }),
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
      setErrorMsg("Failed to load Supabase workspace telemetry.");
    } finally {
      setLoadingData(false);
    }
  }, [userEmail]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      dialog.setAttribute("closedby", "any");
      if (!dialog.open) {
        dialog.showModal();
      }
      void loadCloudData();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, loadCloudData]);

  // Fallback light-dismiss for browsers lacking native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && dialog.open) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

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
      setStatusMsg(`Created workspace "${json.workspace?.name}".`);
      await loadCloudData();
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
        setErrorMsg(json.error ?? "Failed to schedule monitor.");
        return;
      }
      setStatusMsg(
        `Scheduled ${monitorCadence} monitor for "${currentAuditParams.query}".`,
      );
      await loadCloudData();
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
      const json = (await res.json()) as {
        error?: string;
        shortUrl?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Unable to create Razorpay payment link.");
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
    <dialog
      ref={dialogRef}
      aria-labelledby="cloud-hub-title"
      onClose={onClose}
      className="cloud-hub-dialog fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full max-w-2xl border-l border-[#e4e4e7] bg-white p-0 text-[#18181b] shadow-2xl"
    >
      <div className="flex h-full flex-col">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#e4e4e7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18181b] text-white">
              <Cloud className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h1 id="cloud-hub-title" className="text-sm font-semibold text-[#18181b]">
                <span className="zerocite-gradient-text">ZeroCite</span> Cloud Hub
              </h1>
              <p className="text-[11px] text-[#52525b]">
                Supabase Workspaces, API Keys, Monitors, Billing &amp; URL Studio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close Cloud Hub"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e4e7] text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#18181b]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap gap-1 border-b border-[#e4e4e7] bg-[#fafafa] px-5 py-2.5">
          {(
            [
              { id: "workspaces", label: "Workspaces", icon: FolderGit2 },
              { id: "keys", label: "API Keys", icon: KeyRound },
              { id: "monitors", label: "Monitors", icon: Bell },
              { id: "billing", label: "Billing & Studio", icon: CreditCard },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#18181b] text-white"
                    : "text-[#52525b] hover:bg-white hover:text-[#18181b]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-[#fff1f2] px-3 py-2 text-[#be123c]"
            >
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800"
            >
              {statusMsg}
            </div>
          )}

          {!userEmail ? (
            <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-5 text-center">
              <h2 className="text-sm font-semibold text-[#18181b]">
                Sign in to unlock Cloud Workspaces
              </h2>
              <p className="mt-1.5 text-xs text-[#52525b]">
                Manage multi-tenant Postgres workspaces, issue{" "}
                <code className="font-mono">zc_live_*</code> API keys, schedule
                daily citation monitors, and upgrade via Razorpay.
              </p>
              <Link
                href={loginHref}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#18181b] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
              >
                <span>Sign In to Cloud Workspace →</span>
              </Link>
            </div>
          ) : loadingData ? (
            <div className="flex items-center gap-2 py-8 text-[#52525b]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading workspace data from Supabase…</span>
            </div>
          ) : (
            <>
              {activeTab === "workspaces" && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-[#52525b]">
                          Signed-In Member
                        </div>
                        <div className="font-mono text-xs font-semibold text-[#18181b]">
                          {userEmail}
                        </div>
                      </div>
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase text-indigo-700">
                        Plan: {subscription?.plan ?? "free"} ·{" "}
                        {subscription?.creditBalance ?? 0} cr balance
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="mb-2 text-xs font-semibold text-[#18181b]">
                      Your Workspaces ({workspaces.length})
                    </h2>
                    <div className="space-y-2">
                      {workspaces.map((ws) => (
                        <div
                          key={ws.id}
                          className="flex items-center justify-between rounded-lg border border-[#e4e4e7] px-3 py-2"
                        >
                          <div>
                            <div className="font-semibold text-[#18181b]">
                              {ws.name}
                            </div>
                            <div className="font-mono text-[11px] text-[#71717a]">
                              {ws.slug}
                            </div>
                          </div>
                          <span className="rounded bg-[#f4f4f5] px-2 py-0.5 text-[11px] font-medium uppercase text-[#52525b]">
                            {ws.role}
                          </span>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleCreateWorkspace} className="mt-3 flex gap-2">
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder="New team workspace name"
                        className="h-9 flex-1 rounded-lg border border-[#e4e4e7] px-3 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#18181b] px-3 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Create</span>
                      </button>
                    </form>
                  </div>

                  <div>
                    <h2 className="mb-2 text-xs font-semibold text-[#18181b]">
                      Recent Saved Supabase Audits ({auditRuns.length})
                    </h2>
                    {auditRuns.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[#e4e4e7] p-3 text-[#71717a]">
                        Run a Live or persisted audit to see cloud history here.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {auditRuns.map((run) => (
                          <div
                            key={run.id}
                            className="flex items-center justify-between rounded-lg border border-[#e4e4e7] px-3 py-2"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate font-medium text-[#18181b]">
                                {run.query}
                              </div>
                              <div className="font-mono text-[10px] text-[#71717a]">
                                {run.targetDomain ?? "no target"} vs{" "}
                                {run.competitorDomain ?? "auto"} · {run.country.toUpperCase()}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-[#52525b]">
                              {run.totalEstimatedCredits} cr
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "keys" && (
                <div className="space-y-4">
                  <form onSubmit={handleCreateApiKey} className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={keyName}
                      onChange={(e) => setKeyName(e.target.value)}
                      placeholder="Key label (e.g. CI / Cursor Agent)"
                      className="h-9 flex-1 rounded-lg border border-[#e4e4e7] px-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#18181b] px-3 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Issue Key</span>
                    </button>
                  </form>

                  {issuedPlaintextKey && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                      <div className="font-semibold text-amber-900">
                        Copy your new API key now (shown once):
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <code className="flex-1 truncate rounded border border-amber-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#18181b]">
                          {issuedPlaintextKey}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopyIssuedKey()}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-[#18181b]"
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
                      <p className="rounded-lg border border-dashed border-[#e4e4e7] p-3 text-[#71717a]">
                        No API keys issued in this workspace yet.
                      </p>
                    ) : (
                      apiKeys.map((k) => (
                        <div
                          key={k.id}
                          className="flex items-center justify-between rounded-lg border border-[#e4e4e7] px-3 py-2"
                        >
                          <div>
                            <div className="font-semibold text-[#18181b]">{k.name}</div>
                            <div className="font-mono text-[11px] text-[#71717a]">
                              {k.keyPrefix}••••••••{" "}
                              {k.revokedAt ? "· Revoked" : "· Active"}
                            </div>
                          </div>
                          {!k.revokedAt && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => void handleRevokeKey(k.id)}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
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

              {activeTab === "monitors" && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4">
                    <h2 className="font-semibold text-[#18181b]">
                      Schedule Current Query Monitor
                    </h2>
                    <p className="mt-1 font-mono text-[11px] text-[#52525b]">
                      &ldquo;{currentAuditParams.query}&rdquo; (
                      {currentAuditParams.targetDomain || "any"} vs{" "}
                      {currentAuditParams.competitorDomain || "auto"})
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        aria-label="Monitor cadence"
                        value={monitorCadence}
                        onChange={(e) =>
                          setMonitorCadence(e.target.value as "daily" | "weekly")
                        }
                        className="h-9 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-xs"
                      >
                        <option value="weekly">Weekly</option>
                        <option value="daily">Daily</option>
                      </select>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleScheduleMonitor()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181b] px-3 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save Monitor</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h2 className="font-semibold text-[#18181b]">
                      Scheduled Monitors ({monitors.length})
                    </h2>
                    {monitors.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-[#e4e4e7] p-3 text-[#71717a]">
                        No scheduled citation monitors saved yet.
                      </p>
                    ) : (
                      monitors.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-[#e4e4e7] px-3 py-2"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate font-medium text-[#18181b]">
                              {m.query}
                            </div>
                            <div className="font-mono text-[10px] text-[#71717a]">
                              {m.targetDomain ?? "auto"} vs {m.competitorDomain ?? "auto"} ·{" "}
                              {m.country.toUpperCase()}
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-[#f4f4f5] px-2 py-0.5 font-mono text-[10px] uppercase text-[#52525b]">
                            {m.cadence}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === "billing" && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold text-[#18181b]">
                        Razorpay Subscriptions &amp; Credits
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                          razorpayConfigured
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {razorpayConfigured
                          ? "Razorpay Ready"
                          : "Razorpay Keys Pending (.env.local)"}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#e4e4e7] bg-white p-3">
                        <div className="font-semibold text-[#18181b]">Pro · ₹1,999/mo</div>
                        <div className="mt-0.5 text-[11px] text-[#52525b]">
                          2,000 Scrapingdog credits (~54 live audits)
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleUpgrade("pro")}
                          className="mt-3 w-full rounded-lg bg-[#18181b] py-1.5 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          Upgrade to Pro
                        </button>
                      </div>
                      <div className="rounded-lg border border-[#e4e4e7] bg-white p-3">
                        <div className="font-semibold text-[#18181b]">Agency · ₹7,999/mo</div>
                        <div className="mt-0.5 text-[11px] text-[#52525b]">
                          10,000 credits (~270 live audits) + teams
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleUpgrade("agency")}
                          className="mt-3 w-full rounded-lg border border-[#e4e4e7] bg-[#fafafa] py-1.5 font-semibold text-[#18181b] hover:bg-[#f4f4f5] disabled:opacity-50"
                        >
                          Upgrade to Agency
                        </button>
                      </div>
                    </div>

                    {orders.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-[#e4e4e7] pt-3">
                        <div className="font-semibold text-[#18181b]">Recent Orders</div>
                        {orders.map((o) => (
                          <div
                            key={o.id}
                            className="flex items-center justify-between font-mono text-[11px] text-[#52525b]"
                          >
                            <span>
                              {o.plan.toUpperCase()} · ₹{(o.amountPaise / 100).toLocaleString()}
                            </span>
                            <span className="uppercase">{o.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Studio URL Scraper */}
                  <div className="rounded-xl border border-[#e4e4e7] p-4">
                    <div className="flex items-center gap-1.5 font-semibold text-[#18181b]">
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Scrapingdog Studio URL Inspector</span>
                    </div>
                    <form onSubmit={handleStudioScrape} className="mt-2.5 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          required
                          value={studioUrl}
                          onChange={(e) => setStudioUrl(e.target.value)}
                          placeholder="https://example.com/pricing"
                          className="h-9 flex-1 rounded-lg border border-[#e4e4e7] px-3 font-mono text-[11px]"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="h-9 rounded-lg bg-[#18181b] px-3 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          Scrape
                        </button>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#52525b]">
                        <input
                          type="checkbox"
                          checked={studioDynamic}
                          onChange={(e) => setStudioDynamic(e.target.checked)}
                        />
                        <span>Use headless JS browser (`dynamic=true`, 5 cr)</span>
                      </label>
                    </form>
                    {studioMarkdown !== null && (
                      <pre className="mt-3 max-h-48 overflow-auto rounded-lg border border-[#e4e4e7] bg-[#0b0f17] p-3 font-mono text-[11px] text-zinc-200">
                        {studioMarkdown.slice(0, 1800) || "(Empty output)"}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
