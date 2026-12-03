import crypto from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  getMemoryStore,
  type ApiKeyRecord,
  type WorkspaceRecord,
} from "./memory-store";

export interface IssuedApiKey {
  plaintextKey: string;
  record: ApiKeyRecord;
}

export function hashApiKeyToken(plaintextKey: string): string {
  return crypto.createHash("sha256").update(plaintextKey.trim()).digest("hex");
}

/**
 * Generates a new ZeroCite API key (`zc_live_...`), returning the plaintext token once
 * while storing only its SHA-256 digest + safe display prefix in Supabase/memory.
 */
export async function issueWorkspaceApiKey(input: {
  workspaceId: string;
  createdBy?: string | null;
  name: string;
}): Promise<IssuedApiKey> {
  const secretSuffix = crypto.randomBytes(24).toString("hex");
  const plaintextKey = `zc_live_${secretSuffix}`;
  const keyHash = hashApiKeyToken(plaintextKey);
  const keyPrefix = plaintextKey.slice(0, 14);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  const record: ApiKeyRecord = {
    id,
    workspaceId: input.workspaceId,
    createdBy: input.createdBy ?? null,
    name: input.name,
    keyPrefix,
    keyHash,
    lastUsedAt: null,
    revokedAt: null,
    createdAt,
  };

  getMemoryStore().apiKeys.set(keyHash, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error } = await supabase.from("api_keys").insert({
      id: record.id,
      workspace_id: record.workspaceId,
      created_by: record.createdBy,
      name: record.name,
      key_prefix: record.keyPrefix,
      key_hash: record.keyHash,
      created_at: record.createdAt,
    });

    if (error) {
      throw new Error(`Failed to persist API key: ${error.message}`);
    }
  }

  return { plaintextKey, record };
}

/**
 * Validates a `zc_live_...` bearer key by SHA-256 digest and checks revocation.
 */
export async function verifyApiKeyToken(
  plaintextKey: string,
): Promise<ApiKeyRecord | null> {
  if (!plaintextKey.startsWith("zc_live_")) {
    return null;
  }

  const keyHash = hashApiKeyToken(plaintextKey);
  const supabase = getSupabaseAdminClient();

  if (supabase) {
    const { data, error } = await supabase
      .from("api_keys")
      .select("*")
      .eq("key_hash", keyHash)
      .is("revoked_at", null)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to verify API key: ${error.message}`);
    }

    if (data) {
      const { error: touchErr } = await supabase
        .from("api_keys")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", data.id);
      if (touchErr) {
        console.warn("[ZeroCite] Failed to update api_keys.last_used_at:", touchErr.message);
      }

      return {
        id: data.id,
        workspaceId: data.workspace_id,
        createdBy: data.created_by,
        name: data.name,
        keyPrefix: data.key_prefix,
        keyHash: data.key_hash,
        lastUsedAt: data.last_used_at,
        revokedAt: data.revoked_at,
        createdAt: data.created_at,
      };
    }
  }

  const memRecord = getMemoryStore().apiKeys.get(keyHash);
  if (!memRecord || memRecord.revokedAt) {
    return null;
  }

  memRecord.lastUsedAt = new Date().toISOString();
  return memRecord;
}

export async function listWorkspaceApiKeys(
  workspaceId: string,
): Promise<Array<Omit<ApiKeyRecord, "keyHash">>> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("api_keys")
      .select("id, workspace_id, created_by, name, key_prefix, last_used_at, revoked_at, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Failed to list API keys: ${error.message}`);
    }

    if (data) {
      return data.map((row) => ({
        id: row.id,
        workspaceId: row.workspace_id,
        createdBy: row.created_by,
        name: row.name,
        keyPrefix: row.key_prefix,
        lastUsedAt: row.last_used_at,
        revokedAt: row.revoked_at,
        createdAt: row.created_at,
      }));
    }
  }

  return [...getMemoryStore().apiKeys.values()]
    .filter((k) => k.workspaceId === workspaceId)
    .map((k) => ({
      id: k.id,
      workspaceId: k.workspaceId,
      createdBy: k.createdBy,
      name: k.name,
      keyPrefix: k.keyPrefix,
      lastUsedAt: k.lastUsedAt,
      revokedAt: k.revokedAt,
      createdAt: k.createdAt,
    }))
    .reverse();
}

export async function revokeWorkspaceApiKey(
  id: string,
  workspaceId: string,
): Promise<boolean> {
  const nowIso = new Date().toISOString();
  let revokedInMem = false;
  for (const [hash, rec] of getMemoryStore().apiKeys.entries()) {
    if (rec.id === id && rec.workspaceId === workspaceId && !rec.revokedAt) {
      getMemoryStore().apiKeys.set(hash, { ...rec, revokedAt: nowIso });
      revokedInMem = true;
    }
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) return revokedInMem;

  const { data, error } = await supabase
    .from("api_keys")
    .update({ revoked_at: nowIso })
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .is("revoked_at", null)
    .select("id");

  if (error) {
    throw new Error(`Failed to revoke API key: ${error.message}`);
  }

  return (data?.length ?? 0) > 0 || revokedInMem;
}

export async function getUserDefaultWorkspaceId(
  userId: string,
): Promise<string | null> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("default_workspace_id")
    .eq("id", userId)
    .maybeSingle();

  if (error) return null;
  return data?.default_workspace_id ?? null;
}

export async function listUserWorkspaces(
  userId: string,
): Promise<WorkspaceRecord[]> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role, workspaces(id, slug, name, owner_id, created_at)")
      .eq("user_id", userId);

    if (error) {
      throw new Error(`Failed to list user workspaces: ${error.message}`);
    }

    if (data) {
      return data.flatMap((row) => {
        const ws = Array.isArray(row.workspaces)
          ? row.workspaces[0]
          : row.workspaces;
        if (!ws) return [];
        const role =
          row.role === "owner" || row.role === "admin" ? row.role : "member";
        return [
          {
            id: ws.id,
            slug: ws.slug,
            name: ws.name,
            ownerId: ws.owner_id,
            role,
            createdAt: ws.created_at,
          },
        ];
      });
    }
  }

  return [...getMemoryStore().workspaces.values()].filter(
    (ws) => ws.ownerId === userId,
  );
}

export async function createWorkspaceForUser(input: {
  ownerId: string;
  name: string;
}): Promise<WorkspaceRecord> {
  const id = crypto.randomUUID();
  const slugBase = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const slug = `${slugBase || "team"}-${id.slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  const record: WorkspaceRecord = {
    id,
    slug,
    name: input.name,
    ownerId: input.ownerId,
    role: "owner",
    createdAt,
  };

  getMemoryStore().workspaces.set(id, record);

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { error: wsErr } = await supabase.from("workspaces").insert({
      id,
      slug,
      name: input.name,
      owner_id: input.ownerId,
      created_at: createdAt,
      updated_at: createdAt,
    });
    if (wsErr) {
      throw new Error(`Failed to create workspace: ${wsErr.message}`);
    }

    const { error: memErr } = await supabase.from("workspace_members").insert({
      workspace_id: id,
      user_id: input.ownerId,
      role: "owner",
      created_at: createdAt,
    });
    if (memErr) {
      throw new Error(`Failed to add workspace owner membership: ${memErr.message}`);
    }

    await supabase.from("subscriptions").upsert(
      {
        subscriber_key: `workspace:${id}`,
        user_id: input.ownerId,
        workspace_id: id,
        plan: "free",
        monthly_credit_quota: 0,
        status: "active",
      },
      { onConflict: "subscriber_key" },
    );

    await supabase
      .from("profiles")
      .update({ default_workspace_id: id })
      .eq("id", input.ownerId);
  }

  return record;
}

export async function switchActiveWorkspaceForUser(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data: membership, error: memErr } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();

    if (memErr || !membership) return false;

    const { error: updateErr } = await supabase
      .from("profiles")
      .update({ default_workspace_id: workspaceId })
      .eq("id", userId);

    return !updateErr;
  }

  const ws = getMemoryStore().workspaces.get(workspaceId);
  return Boolean(ws && ws.ownerId === userId);
}

export async function getWorkspaceMemberRole(
  workspaceId: string,
  userId: string,
): Promise<"owner" | "admin" | "member" | null> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) return null;
    if (data.role === "owner" || data.role === "admin" || data.role === "member") {
      return data.role;
    }
    return null;
  }

  const ws = getMemoryStore().workspaces.get(workspaceId);
  if (!ws) return null;
  return ws.ownerId === userId ? "owner" : null;
}
