import net from "node:net";
import type { Request } from "express";

export interface ClientIpTrustOptions {
  trustProxy: number;
  trustedProxyCidrs?: string[];
  compiledBlockList?: net.BlockList | null;
}

function normalizeIp(raw: string | undefined | null): string | null {
  if (!raw) {
    return null;
  }
  let trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    if (closeIdx === -1) {
      return null;
    }
    trimmed = trimmed.slice(1, closeIdx);
  } else if (trimmed.includes(":") && net.isIP(trimmed) === 0) {
    // Strip optional IPv4:port (e.g. "203.0.113.5:54321") when not a bare IPv6 literal.
    const lastColon = trimmed.lastIndexOf(":");
    const hostPart = trimmed.slice(0, lastColon);
    const portPart = trimmed.slice(lastColon + 1);
    if (/^\d+$/.test(portPart) && net.isIP(hostPart) === 4) {
      trimmed = hostPart;
    }
  }

  if (trimmed.startsWith("::ffff:")) {
    const v4 = trimmed.slice(7);
    if (net.isIP(v4) === 4) {
      return v4;
    }
  }

  return net.isIP(trimmed) !== 0 ? trimmed : null;
}

export function compileTrustedProxyCidrs(cidrs: string[] | undefined): net.BlockList | null {
  if (!cidrs || cidrs.length === 0) {
    return null;
  }
  const blockList = new net.BlockList();
  for (const rawCidr of cidrs) {
    const cidr = rawCidr.trim();
    if (!cidr) {
      continue;
    }
    const [addr, prefixRaw] = cidr.split("/");
    const ipType = net.isIP(addr ?? "");
    const prefix = Number(prefixRaw);
    if (
      (ipType !== 4 && ipType !== 6) ||
      !Number.isInteger(prefix) ||
      prefix < 0 ||
      (ipType === 4 && prefix > 32) ||
      (ipType === 6 && prefix > 128)
    ) {
      throw new Error(`Invalid TRUSTED_PROXY_CIDRS entry: ${cidr}`);
    }
    blockList.addSubnet(addr!, prefix, ipType === 4 ? "ipv4" : "ipv6");
  }
  return blockList;
}

function ipMatchesBlockList(ip: string, blockList: net.BlockList | null): boolean {
  if (!blockList) {
    return false;
  }
  const version = net.isIP(ip);
  if (version === 4) {
    return blockList.check(ip, "ipv4");
  }
  if (version === 6) {
    return blockList.check(ip, "ipv6");
  }
  return false;
}

/**
 * Parses RFC 7239 Forwarded header entries left-to-right into valid IPs per element,
 * returning null at any element with a missing, obfuscated (_hidden/unknown), or malformed `for=`.
 */
function parseForwardedElements(header: string): Array<string | null> {
  return header.split(",").map((element) => {
    const params = element.split(";");
    for (const param of params) {
      const eqIdx = param.indexOf("=");
      if (eqIdx === -1) {
        continue;
      }
      const key = param.slice(0, eqIdx).trim().toLowerCase();
      if (key === "for") {
        const val = param.slice(eqIdx + 1).trim();
        return normalizeIp(val);
      }
    }
    return null;
  });
}

function peelRightToLeft(
  entries: Array<string | null>,
  fallback: string,
  trustProxy: number,
  blockList: net.BlockList | null,
): string {
  let hopsToSkip = Math.max(0, trustProxy - 1);
  let candidate = fallback;

  for (let i = entries.length - 1; i >= 0; i--) {
    const parsedIp = entries[i];
    if (!parsedIp) {
      // Stop immediately on malformed or obfuscated entries so left-hand spoofed IPs are ignored.
      return candidate;
    }
    candidate = parsedIp;

    if (ipMatchesBlockList(parsedIp, blockList)) {
      continue;
    }
    if (hopsToSkip > 0) {
      hopsToSkip--;
      continue;
    }
    return candidate;
  }

  return candidate;
}

/**
 * Resolves the untrusted client IP by walking X-Forwarded-For (or RFC 7239 Forwarded when
 * X-Forwarded-For is omitted, such as AWS API Gateway HTTP API) right-to-left along trusted hops.
 */
export function resolveClientIp(req: Request, options: ClientIpTrustOptions): string {
  const remoteIp = normalizeIp(req.socket?.remoteAddress) ?? "127.0.0.1";
  if (options.trustProxy <= 0) {
    return remoteIp;
  }

  const blockList =
    options.compiledBlockList !== undefined
      ? options.compiledBlockList
      : compileTrustedProxyCidrs(options.trustedProxyCidrs);
  if (blockList && !ipMatchesBlockList(remoteIp, blockList)) {
    return remoteIp;
  }

  const xffHeader = req.get("x-forwarded-for")?.trim();
  if (xffHeader) {
    const parsedEntries = xffHeader.split(",").map((part) => normalizeIp(part));
    return peelRightToLeft(parsedEntries, remoteIp, options.trustProxy, blockList);
  }

  const forwardedHeader = req.get("forwarded")?.trim();
  if (forwardedHeader) {
    const parsedEntries = parseForwardedElements(forwardedHeader);
    return peelRightToLeft(parsedEntries, remoteIp, options.trustProxy, blockList);
  }

  return remoteIp;
}
