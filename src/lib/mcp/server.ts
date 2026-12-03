import { z } from "zod";
import {
  consumeCachedAuditQuota,
  consumeSubscriberCredits,
  saveAuditRun,
} from "@/lib/db";
import {
  computeAuditHistoryDiff,
  executeAuditPipeline,
  scorePageMarkdown,
} from "@/lib/geo";
import {
  checkPaidQuotaAvailability,
  resolveAuditReportForActor,
  type AuthenticatedActor,
} from "@/lib/security";

export const ZEROCITE_MCP_PROTOCOL_VERSION = "2024-11-05";

export const ZEROCITE_MCP_TOOLS = [
  {
    name: "run_aeo_geo_audit",
    description:
      "Run a domain-agnostic AEO (Google Answer Box / Featured Snippet) + GEO (Google AI Overview, AI Mode, ChatGPT) citation audit for any query and optional target/competitor domains.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query to audit." },
        targetDomain: {
          type: "string",
          description: "Optional target domain (e.g. stripe.com).",
        },
        competitorDomain: {
          type: "string",
          description: "Optional competitor domain to benchmark against.",
        },
        country: {
          type: "string",
          enum: ["in", "us", "uk"],
          default: "in",
          description: "Target search locale.",
        },
        mode: {
          type: "string",
          enum: ["cached", "live"],
          default: "cached",
          description: "Use 'cached' for 0-credit demo/cache or 'live' for fresh Scrapingdog collection.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "score_page_markdown",
    description:
      "Score any Markdown or HTML page against ZeroCite's 6-signal GEO rubric (0-6 signals, 0-100 CiteScore) with per-signal evidence and recommendations. Uses 0 API credits.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Page URL." },
        markdown: { type: "string", description: "Page Markdown or HTML content." },
        query: { type: "string", description: "Target search query." },
        peopleAlsoAskQuestions: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of People Also Ask questions to check alignment.",
        },
      },
      required: ["url", "markdown"],
    },
  },
  {
    name: "generate_geo_patch",
    description:
      "Generate a copyable Markdown answer block, Schema.org JSON-LD (Product or FAQPage), and coding-agent fix prompt for a query and target domain.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query to optimize for." },
        targetDomain: { type: "string", description: "Target domain." },
        competitorDomain: { type: "string", description: "Optional competitor domain." },
        country: { type: "string", enum: ["in", "us", "uk"], default: "in" },
        mode: { type: "string", enum: ["cached", "live"], default: "cached" },
      },
      required: ["query"],
    },
  },
  {
    name: "compare_citation_diff",
    description:
      "Compare two persisted ZeroCite audit runs (baselineAuditId vs currentAuditId) to measure CiteScore, AEO Answer Box, and AI citation lift or regressions.",
    inputSchema: {
      type: "object",
      properties: {
        baselineAuditId: { type: "string", description: "Earlier audit ID." },
        currentAuditId: { type: "string", description: "Newer audit ID." },
      },
      required: ["baselineAuditId", "currentAuditId"],
    },
  },
] as const;

const RunAuditArgsSchema = z.object({
  query: z.string().trim().min(2).max(240),
  targetDomain: z.string().trim().max(120).optional(),
  competitorDomain: z.string().trim().max(120).optional(),
  country: z.enum(["in", "us", "uk"]).optional().default("in"),
  mode: z.enum(["cached", "live"]).optional().default("cached"),
});

const ScoreMarkdownArgsSchema = z.object({
  url: z.string().trim().min(4).max(500),
  markdown: z.string().trim().min(1).max(100_000),
  query: z.string().trim().max(240).optional().default(""),
  peopleAlsoAskQuestions: z.array(z.string().trim().min(1)).max(20).optional().default([]),
});

const CompareDiffArgsSchema = z.object({
  baselineAuditId: z.string().trim().min(2).max(120),
  currentAuditId: z.string().trim().min(2).max(120),
});

export interface McpJsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface McpJsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function textResult(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
    ...(isError ? { isError: true } : {}),
  };
}

async function runAuditWithQuota(
  args: z.infer<typeof RunAuditArgsSchema>,
  actor?: AuthenticatedActor | null,
) {
  const enforceQuota = process.env.ZEROCITE_ENFORCE_AUTH_FOR_LIVE === "true";
  if (args.mode === "live" && enforceQuota && actor) {
    const quotaError = await checkPaidQuotaAvailability(actor, 32);
    if (quotaError) {
      const errBody = (await quotaError.json()) as { error?: string };
      return { ok: false as const, error: errBody.error ?? "Quota exceeded." };
    }
  }

  if (args.mode === "cached" && enforceQuota && actor) {
    const cachedQuota = await consumeCachedAuditQuota(actor.subscriberKey, 25);
    if (!cachedQuota.allowed) {
      return {
        ok: false as const,
        error: "Daily cached audit quota reached for this workspace.",
      };
    }
  }

  const outcome = await executeAuditPipeline({
    query: args.query,
    targetDomain: args.targetDomain,
    competitorDomain: args.competitorDomain,
    country: args.country,
    mode: args.mode,
    auditScope:
      args.targetDomain && args.competitorDomain
        ? "compare"
        : args.targetDomain
          ? "single"
          : "query",
  });

  if (!outcome.ok) {
    return { ok: false as const, error: outcome.error };
  }

  if (args.mode === "live" && outcome.report.totalEstimatedCredits > 0 && actor) {
    await consumeSubscriberCredits(
      actor.subscriberKey,
      outcome.report.totalEstimatedCredits,
    );
  }

  if (actor) {
    await saveAuditRun(outcome.report, {
      userId: actor.userId,
      workspaceId: actor.workspaceId,
    });
  }

  return { ok: true as const, report: outcome.report };
}

export async function handleMcpJsonRpc(
  req: McpJsonRpcRequest,
  context: { actor?: AuthenticatedActor | null } = {},
): Promise<McpJsonRpcResponse> {
  const id = req.id ?? null;

  if (req.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: ZEROCITE_MCP_PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: "zerocite-mcp",
          version: "0.1.0",
        },
      },
    };
  }

  if (req.method === "notifications/initialized" || req.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (req.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: ZEROCITE_MCP_TOOLS },
    };
  }

  if (req.method !== "tools/call") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  }

  const toolName = String(req.params?.name ?? "");
  const rawArgs = (req.params?.arguments ?? {}) as Record<string, unknown>;

  if (toolName === "score_page_markdown") {
    const parsed = ScoreMarkdownArgsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(
          { error: "Invalid arguments", issues: parsed.error.issues },
          true,
        ),
      };
    }

    const analysis = scorePageMarkdown({
      role: "target",
      url: parsed.data.url,
      markdown: parsed.data.markdown,
      scrapeMode: "snapshot",
      query: parsed.data.query,
      peopleAlsoAsk: parsed.data.peopleAlsoAskQuestions.map((question) => ({
        question,
        snippet: "",
      })),
    });

    return {
      jsonrpc: "2.0",
      id,
      result: textResult(analysis),
    };
  }

  if (toolName === "run_aeo_geo_audit") {
    const parsed = RunAuditArgsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(
          { error: "Invalid arguments", issues: parsed.error.issues },
          true,
        ),
      };
    }

    const res = await runAuditWithQuota(parsed.data, context.actor);
    if (!res.ok) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({ error: res.error }, true),
      };
    }

    const r = res.report;
    return {
      jsonrpc: "2.0",
      id,
      result: textResult({
        auditId: r.auditId,
        query: r.query,
        country: r.country,
        mode: r.mode,
        overlapPercent: r.overlapPercent,
        answerBox: r.answerBox ?? null,
        topParadoxDomain: r.topParadoxDomain,
        topAiWinnerDomain: r.topAiWinnerDomain,
        quantitativeMetrics: r.quantitativeMetrics ?? null,
        rivalScorecard: r.rivalScorecard,
        missingSignalsForTarget: r.passageDiff.missingSignalsForTarget,
        simulatedAfterScore: r.passageDiff.simulatedAfterScore,
        totalEstimatedCredits: r.totalEstimatedCredits,
      }),
    };
  }

  if (toolName === "generate_geo_patch") {
    const parsed = RunAuditArgsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(
          { error: "Invalid arguments", issues: parsed.error.issues },
          true,
        ),
      };
    }

    const res = await runAuditWithQuota(parsed.data, context.actor);
    if (!res.ok) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({ error: res.error }, true),
      };
    }

    const r = res.report;
    return {
      jsonrpc: "2.0",
      id,
      result: textResult({
        auditId: r.auditId,
        query: r.query,
        targetDomain: r.targetDomain ?? null,
        jsonLdType: r.passageDiff.jsonLdType,
        jsonLdNote: r.passageDiff.jsonLdNote,
        simulatedAfterScore: r.passageDiff.simulatedAfterScore,
        simulatedAfterCiteScore: r.passageDiff.simulatedAfterCiteScore ?? null,
        markdownPatch: r.passageDiff.markdownPatch,
        jsonLdPatch: r.passageDiff.jsonLdPatch,
        agentPrompt: r.passageDiff.agentPrompt,
      }),
    };
  }

  if (toolName === "compare_citation_diff") {
    if (!context.actor) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(
          { error: "Authentication is required to load persisted audit runs." },
          true,
        ),
      };
    }

    const parsed = CompareDiffArgsSchema.safeParse(rawArgs);
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(
          { error: "Invalid arguments", issues: parsed.error.issues },
          true,
        ),
      };
    }

    const [baselineRes, currentRes] = await Promise.all([
      resolveAuditReportForActor({
        auditId: parsed.data.baselineAuditId,
        actor: context.actor,
      }),
      resolveAuditReportForActor({
        auditId: parsed.data.currentAuditId,
        actor: context.actor,
      }),
    ]);

    if (!baselineRes.ok) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({ error: baselineRes.error }, true),
      };
    }
    if (!currentRes.ok) {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({ error: currentRes.error }, true),
      };
    }

    const diff = computeAuditHistoryDiff(baselineRes.report, currentRes.report);
    return {
      jsonrpc: "2.0",
      id,
      result: textResult(diff),
    };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32602, message: `Unknown tool: ${toolName}` },
  };
}
