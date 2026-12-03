import { NextResponse } from "next/server";
import {
  handleMcpJsonRpc,
  ZEROCITE_MCP_PROTOCOL_VERSION,
  ZEROCITE_MCP_TOOLS,
  type McpJsonRpcRequest,
} from "@/lib/mcp/server";
import { authenticateRequest, enforceRouteRateLimit } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(
    {
      name: "zerocite-mcp",
      protocolVersion: ZEROCITE_MCP_PROTOCOL_VERSION,
      transport: "http-jsonrpc",
      auth: "Bearer zc_live_<workspace_api_key> or authenticated session",
      tools: ZEROCITE_MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
      })),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const rateError = await enforceRouteRateLimit(request, "mcp", 60, 60_000);
  if (rateError) return rateError;

  const auth = await authenticateRequest(request, { requireAuth: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON." },
      },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || !("method" in body)) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid Request: missing method." },
      },
      { status: 400 },
    );
  }

  const rpcResponse = await handleMcpJsonRpc(body as McpJsonRpcRequest, {
    actor: auth.actor ?? null,
  });

  return NextResponse.json(rpcResponse, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
