"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RiAddLine,
  RiBellLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { AuditReportPayload } from "@/lib/geo/types";
import { CitationDiffHistoryCard } from "./aeo-diff-cards";

interface MonitorRow {
  id: string;
  query: string;
  targetDomain: string | null;
  competitorDomain: string | null;
  country: string;
  cadence: "daily" | "weekly";
  enabled: boolean;
  lastRunAt: string | null;
  lastSignalScore: number | null;
}

interface AuditRunRow {
  id?: string;
  auditId: string;
  query: string;
  targetDomain: string | null;
  country: string;
  mode: string;
  overlapPercent: number;
  targetScore: number | null;
  createdAt: string;
}

export function BoardMonitorsDiffView({
  report,
  isAuthenticated,
  onSelectRun,
}: {
  report: AuditReportPayload | null;
  isAuthenticated: boolean;
  onSelectRun?: (auditId: string) => void;
}) {
  const [monitors, setMonitors] = useState<MonitorRow[]>([]);
  const [runs, setRuns] = useState<AuditRunRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [queryInput, setQueryInput] = useState(report?.query ?? "");
  const [domainInput, setDomainInput] = useState(report?.targetDomain ?? "");
  const [cadence, setCadence] = useState<"daily" | "weekly">("weekly");
  const [country, setCountry] = useState<"in" | "us" | "uk">(
    report?.country ?? "in",
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) {
      setMonitors([]);
      setRuns([]);
      return;
    }
    setLoading(true);
    try {
      const [mRes, rRes] = await Promise.all([
        fetch("/api/monitors"),
        fetch("/api/audit?limit=10"),
      ]);
      if (mRes.ok) {
        const mJson = (await mRes.json()) as { monitors?: MonitorRow[] };
        setMonitors(mJson.monitors ?? []);
      }
      if (rRes.ok) {
        const rJson = (await rRes.json()) as { runs?: AuditRunRow[] };
        setRuns(rJson.runs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateMonitor(close: () => void) {
    if (!queryInput.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/monitors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: queryInput.trim(),
          targetDomain: domainInput.trim() || null,
          country,
          cadence,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        setErrorMsg(err.error ?? "Failed to create monitor.");
        return;
      }
      close();
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <CitationDiffHistoryCard report={report} />

      {/* Scheduled Monitors */}
      <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-body-medium font-semibold text-text-primary">
              Scheduled Citation Monitors
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Automated daily or weekly re-audits with regression detection
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiRefreshLine}
              onClick={() => void loadData()}
              disabled={!isAuthenticated || loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="small"
              leadingIcon={RiAddLine}
              onClick={() => {
                setQueryInput(report?.query ?? "");
                setDomainInput(report?.targetDomain ?? "");
                setModalOpen(true);
              }}
              disabled={!isAuthenticated}
            >
              Add Monitor
            </Button>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-6 text-center">
            <RiBellLine
              className="mx-auto h-6 w-6 text-text-secondary"
              aria-hidden="true"
            />
            <p className="mt-2 text-body-medium text-text-primary">
              Sign in to persist Scheduled Monitors
            </p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              No hardcoded monitors are shown — your real Supabase workspace monitors appear here once signed in.
            </p>
          </div>
        ) : monitors.length === 0 ? (
          <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-6 text-center">
            <p className="text-body-medium text-text-primary">
              No scheduled monitors yet
            </p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              Click &ldquo;Add Monitor&rdquo; to track any query and domain automatically.
            </p>
          </div>
        ) : (
          <Table aria-label="Scheduled Monitors" size="sm" selectionMode="none">
            <TableHeader>
              <TableColumn id="query" isRowHeader>
                Query
              </TableColumn>
              <TableColumn id="domain">Target Domain</TableColumn>
              <TableColumn id="cadence">Cadence</TableColumn>
              <TableColumn id="score">Last Score</TableColumn>
              <TableColumn id="status">Status</TableColumn>
            </TableHeader>
            <TableBody>
              {monitors.map((m) => (
                <TableRow key={m.id} id={m.id}>
                  <TableCell>
                    <span className="font-medium text-text-primary">
                      {m.query}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-text-secondary">
                      {m.targetDomain || "Query discovery"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Chip variant="caption" color="blue">
                      {m.cadence}
                    </Chip>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono tabular-nums text-text-primary">
                      {m.lastSignalScore !== null ? `${m.lastSignalScore}/6` : "Pending"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Chip
                      variant="caption"
                      color={m.enabled ? "lime" : "neutral"}
                    >
                      {m.enabled ? "Active" : "Paused"}
                    </Chip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      {/* Persisted Audit Runs */}
      {isAuthenticated && (
        <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
          <div className="mb-3">
            <h3 className="text-body-medium font-semibold text-text-primary">
              Saved Audit History
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Recent workspace runs persisted to Supabase
            </p>
          </div>
          {runs.length === 0 ? (
            <p className="text-body-regular text-text-secondary">
              No saved audit runs yet.
            </p>
          ) : (
            <Table aria-label="Saved Audit History" size="sm" selectionMode="none">
              <TableHeader>
                <TableColumn id="query" isRowHeader>
                  Query
                </TableColumn>
                <TableColumn id="domain">Target</TableColumn>
                <TableColumn id="overlap">Overlap</TableColumn>
                <TableColumn id="mode">Mode</TableColumn>
                <TableColumn id="action">Open</TableColumn>
              </TableHeader>
              <TableBody>
                {runs.map((r) => (
                  <TableRow key={r.auditId} id={r.auditId}>
                    <TableCell>
                      <span className="font-medium text-text-primary">
                        {r.query}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-text-secondary">
                        {r.targetDomain || "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono tabular-nums text-text-primary">
                        {r.overlapPercent}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <Chip
                        variant="caption"
                        color={r.mode === "live" ? "orange" : "neutral"}
                      >
                        {r.mode}
                      </Chip>
                    </TableCell>
                    <TableCell>
                      {onSelectRun && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => onSelectRun(r.auditId)}
                        >
                          Load
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      )}

      <Modal isOpen={modalOpen} onOpenChange={setModalOpen} size="md">
        {({ close }) => (
          <>
            <ModalHeader
              title="Schedule Citation Monitor"
              description="Track a query and target domain automatically for citation or AEO drops."
            />
            <ModalBody className="space-y-3">
              <Input
                label="Query"
                value={queryInput}
                onChange={setQueryInput}
                placeholder="best payment gateway for startups"
              />
              <Input
                label="Target Domain (optional)"
                value={domainInput}
                onChange={setDomainInput}
                placeholder="razorpay.com"
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Cadence"
                  selectedKey={cadence}
                  onSelectionChange={(k) =>
                    setCadence(String(k) === "daily" ? "daily" : "weekly")
                  }
                >
                  <SelectItem id="weekly" textValue="Weekly">
                    Weekly
                  </SelectItem>
                  <SelectItem id="daily" textValue="Daily">
                    Daily
                  </SelectItem>
                </Select>
                <Select
                  label="Locale"
                  selectedKey={country}
                  onSelectionChange={(k) =>
                    setCountry(String(k) as "in" | "us" | "uk")
                  }
                >
                  <SelectItem id="in" textValue="India (IN)">
                    India (IN)
                  </SelectItem>
                  <SelectItem id="us" textValue="United States (US)">
                    United States (US)
                  </SelectItem>
                  <SelectItem id="uk" textValue="United Kingdom (UK)">
                    United Kingdom (UK)
                  </SelectItem>
                </Select>
              </div>
              {errorMsg && (
                <p className="text-caption-1-medium text-status-rose-text">
                  {errorMsg}
                </p>
              )}
            </ModalBody>
            <ModalFooter>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => void handleCreateMonitor(close)}
              >
                {saving ? "Saving..." : "Create Monitor"}
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
