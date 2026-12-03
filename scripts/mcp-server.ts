import readline from "node:readline";
import { handleMcpJsonRpc, type McpJsonRpcRequest } from "../src/lib/mcp/server";

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  try {
    const req = JSON.parse(trimmed) as McpJsonRpcRequest;
    const res = await handleMcpJsonRpc(req, { actor: null });
    // MCP notifications have no id and expect no response.
    if (req.id !== undefined) {
      process.stdout.write(`${JSON.stringify(res)}\n`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid JSON-RPC input.";
    process.stdout.write(
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message },
      })}\n`,
    );
  }
});
