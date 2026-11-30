/**
 * Shared environment & domain identity helpers to avoid duplicated placeholder
 * checks, bearer token slicing, and subscriberKey construction across modules.
 */
export function isConfiguredValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes("your_") &&
    !trimmed.endsWith("_here")
  );
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")?.trim();
  if (!header || !header.toLowerCase().startsWith("bearer ")) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function buildWorkspaceSubscriberKey(workspaceId: string): string {
  return `workspace:${workspaceId}`;
}

export function buildUserSubscriberKey(userId: string): string {
  return `user:${userId}`;
}
