"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RiAddLine,
  RiCheckLine,
  RiDeleteBin6Line,
  RiFileCopyLine,
  RiKey2Line,
  RiTerminalBoxLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/base/input/input";
import { Meter } from "@/components/base/meter/meter";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { TesseraBenchmarkView } from "./tessera-benchmark-view";
import type { AuditReportPayload } from "@/lib/geo/types";

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  revokedAt: string | null;
}

interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export function BoardMcpWorkspaceView({
  report,
  isAuthenticated,
  remainingCredits,
  requestLimit,
  activeWorkspaceName,
  onDataChanged,
}: {
  report: AuditReportPayload | null;
  isAuthenticated: boolean;
  remainingCredits: number;
  requestLimit: number;
  activeWorkspaceName: string;
  onDataChanged: () => void;
}) {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdPlaintextKey, setCreatedPlaintextKey] = useState<string | null>(
    null,
  );
  const [copiedMcp, setCopiedMcp] = useState(false);

  const loadWorkspaceAndKeys = useCallback(async () => {
    if (!isAuthenticated) {
      setKeys([]);
      setWorkspaces([]);
      return;
    }
    const [kRes, wRes] = await Promise.all([
      fetch("/api/keys"),
      fetch("/api/workspaces"),
    ]);
    if (kRes.ok) {
      const kJson = (await kRes.json()) as { keys?: ApiKeyRow[] };
      setKeys(kJson.keys ?? []);
    }
    if (wRes.ok) {
      const wJson = (await wRes.json()) as { workspaces?: WorkspaceRow[] };
      setWorkspaces(wJson.workspaces ?? []);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadWorkspaceAndKeys();
  }, [loadWorkspaceAndKeys]);

  async function handleIssueKey() {
    if (!newKeyName.trim()) return;
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: newKeyName.trim() }),
    });
    if (res.ok) {
      const data = (await res.json()) as { plaintextKey?: string };
      setCreatedPlaintextKey(data.plaintextKey ?? null);
      setNewKeyName("");
      await loadWorkspaceAndKeys();
      onDataChanged();
    }
  }

  async function handleRevokeKey(id: string) {
    const res = await fetch(`/api/keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadWorkspaceAndKeys();
      onDataChanged();
    }
  }

  const mcpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        zerocite: {
          type: "stdio",
          command: "npx",
          args: ["tsx", "scripts/mcp-server.ts"],
        },
        boardui: {
          type: "stdio",
          command: "npx",
          args: ["-y", "boardui@latest", "mcp"],
        },
      },
    },
    null,
    2,
  );

  const usedCredits = Math.max(0, requestLimit - remainingCredits);

  return (
    <div className="space-y-5">
      {/* MCP Connection Card */}
      <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-status-blue-background text-status-blue-text">
              <RiTerminalBoxLine className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-body-medium font-semibold text-text-primary">
                ZeroCite MCP Server (Any Domain / Any Use Case)
              </h3>
              <p className="text-caption-1-regular text-text-secondary">
                Connect Claude Code, Cursor, or Antigravity via stdio or HTTP JSON-RPC at{" "}
                <code className="font-mono">/api/mcp</code>
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="small"
            leadingIcon={copiedMcp ? RiCheckLine : RiFileCopyLine}
            onClick={() => {
              void navigator.clipboard.writeText(mcpConfigSnippet);
              setCopiedMcp(true);
              setTimeout(() => setCopiedMcp(false), 1800);
            }}
          >
            {copiedMcp ? "Copied .mcp.json" : "Copy .mcp.json"}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Chip variant="caption" color="blue">
            run_aeo_geo_audit
          </Chip>
          <Chip variant="caption" color="lime">
            score_page_markdown (0 cr)
          </Chip>
          <Chip variant="caption" color="purple">
            generate_geo_patch
          </Chip>
          <Chip variant="caption" color="orange">
            compare_citation_diff
          </Chip>
        </div>
      </section>

      {/* Workspace & Credit Quota */}
      <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-body-medium font-semibold text-text-primary">
              Workspace &amp; Credit Quota
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Active workspace: {activeWorkspaceName}
            </p>
          </div>
          <Chip variant="caption" color={isAuthenticated ? "lime" : "neutral"}>
            {isAuthenticated
              ? `${workspaces.length || 1} workspace(s)`
              : "Demo mode"}
          </Chip>
        </div>

        <Meter
          label="Scrapingdog API Credits Used"
          value={usedCredits}
          maxValue={Math.max(1, requestLimit)}
          valueLabel={`${remainingCredits.toLocaleString()} remaining`}
          tone={remainingCredits < requestLimit * 0.15 ? "warning" : "accent"}
        />
      </section>

      {/* Workspace API Keys */}
      <section className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-body-medium font-semibold text-text-primary">
              Workspace API Keys (for HTTP /api/mcp)
            </h3>
            <p className="text-caption-1-regular text-text-secondary">
              Pass as Authorization: Bearer zc_live_...
            </p>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-lg border border-border-primary-default bg-background-secondary-default p-5 text-center">
            <RiKey2Line
              className="mx-auto h-5 w-5 text-text-secondary"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-body-medium text-text-primary">
              Sign in to issue Workspace API keys
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-56 flex-1">
                <Input
                  label="Key Label"
                  placeholder="Cursor MCP / CI Pipeline"
                  value={newKeyName}
                  onChange={setNewKeyName}
                />
              </div>
              <Button
                variant="primary"
                leadingIcon={RiAddLine}
                onClick={() => void handleIssueKey()}
              >
                Create Key
              </Button>
            </div>

            {createdPlaintextKey && (
              <div className="rounded-lg border border-status-lime-background bg-status-lime-background/40 p-3 font-mono text-caption-1-medium text-text-primary">
                Copy once now: {createdPlaintextKey}
              </div>
            )}

            {keys.length > 0 && (
              <Table aria-label="Workspace API Keys" size="sm" selectionMode="none">
                <TableHeader>
                  <TableColumn id="name" isRowHeader>
                    Name
                  </TableColumn>
                  <TableColumn id="prefix">Prefix</TableColumn>
                  <TableColumn id="status">Status</TableColumn>
                  <TableColumn id="revoke">Revoke</TableColumn>
                </TableHeader>
                <TableBody>
                  {keys.map((k) => (
                    <TableRow key={k.id} id={k.id}>
                      <TableCell>{k.name}</TableCell>
                      <TableCell>
                        <code className="font-mono">{k.keyPrefix}...</code>
                      </TableCell>
                      <TableCell>
                        <Chip
                          variant="caption"
                          color={k.revokedAt ? "rose" : "lime"}
                        >
                          {k.revokedAt ? "Revoked" : "Active"}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        {!k.revokedAt && (
                          <IconButton
                            aria-label={`Revoke ${k.name}`}
                            icon={RiDeleteBin6Line}
                            size="small"
                            onClick={() => void handleRevokeKey(k.id)}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        )}
      </section>

      {/* Benchmark Suite */}
      <TesseraBenchmarkView report={report} />
    </div>
  );
}
