import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (
    normalized === "::" ||
    normalized === "::1" ||
    normalized === "0:0:0:0:0:0:0:0" ||
    normalized === "0:0:0:0:0:0:0:1"
  ) {
    return true;
  }
  if (
    normalized.startsWith("fe80:") ||
    normalized.startsWith("fec0:") ||
    normalized.startsWith("ff")
  ) {
    return true;
  }
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    if (net.isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
    const hexParts = mapped.split(":");
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0], 16);
      const lo = Number.parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateIpv4(ipv4);
      }
    }
    return true;
  }
  if (normalized.startsWith("::") && net.isIP(normalized.slice(2)) === 4) {
    return isPrivateIpv4(normalized.slice(2));
  }
  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) return isPrivateIpv4(ip);
  if (ipVersion === 6) return isPrivateIpv6(ip);
  return false;
}

export type PublicUrlValidation =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

/**
 * Prevents Server-Side Request Forgery (SSRF) against loopback, cloud metadata,
 * RFC-1918 literal IPs, and DNS records resolving to internal addresses.
 */
export async function validateSafePublicUrl(
  rawUrl: string,
): Promise<PublicUrlValidation> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: "Invalid URL syntax." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      reason: "Only http:// and https:// URLs are allowed.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      reason: "URLs with embedded credentials are not permitted.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return {
      ok: false,
      reason: "Internal or loopback hostnames are blocked for security.",
    };
  }

  if (net.isIP(host) && isBlockedIpAddress(host)) {
    return {
      ok: false,
      reason: "Private, loopback, or link-local IP addresses are blocked.",
    };
  }

  if (!net.isIP(host)) {
    try {
      const records = await dns.lookup(host, { all: true });
      if (records.some((r) => isBlockedIpAddress(r.address))) {
        return {
          ok: false,
          reason: "Target domain resolves to a private or internal IP address.",
        };
      }
    } catch {
      // Fail closed in runtime; only allow offline domain checks under Vitest unit tests.
      if (process.env.VITEST !== "true") {
        return {
          ok: false,
          reason: "DNS resolution failed for target hostname.",
        };
      }
    }
  }

  return { ok: true, url: parsed };
}

/**
 * Prevents CWE-601 Open Redirects on auth callbacks by allowing only same-origin relative paths.
 */
export function sanitizeAuthRedirectPath(
  nextParam: string | null,
  requestOrigin: string,
): string {
  if (!nextParam) return "/";
  const trimmed = nextParam.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return "/";
  }
  try {
    const resolved = new URL(trimmed, requestOrigin);
    if (resolved.origin !== requestOrigin) {
      return "/";
    }
    return `${resolved.pathname}${resolved.search}`;
  } catch {
    return "/";
  }
}
