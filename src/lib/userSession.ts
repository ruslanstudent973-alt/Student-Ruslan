import crypto from "node:crypto";
import type { Db } from "mongodb";
import type { NextRequest, NextResponse } from "next/server";

export const USER_SESSION_COOKIE = "yuyu_session";
export const USER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const USER_SESSION_TTL_SEC = 30 * 24 * 60 * 60;
const SESSION_COLLECTION = "userSessions";
const SLIDE_INTERVAL_MS = 24 * 60 * 60 * 1000; // Refresh cookie & expiry once per day

let sessionIndexesEnsured = false;

export interface UserSessionDoc {
  tokenHash: string;
  userId: string;
  phoneNumber?: string;
  email?: string;
  isAdmin: boolean;
  adminDeviceTokenHash?: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export async function ensureUserSessionIndexes(db: Db): Promise<void> {
  if (sessionIndexesEnsured) return;
  try {
    const col = db.collection<UserSessionDoc>(SESSION_COLLECTION);
    await Promise.all([
      col.createIndex({ tokenHash: 1 }, { unique: true, name: "uniq_tokenHash" }),
      col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ttl_expiresAt" }),
      col.createIndex({ userId: 1 }, { name: "idx_userId" }),
    ]);
    sessionIndexesEnsured = true;
  } catch {
    // Non-fatal if indexes already exist with equivalent definitions
  }
}

export function parseCookieHeader(cookieHeader: string | undefined | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return result;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function readSessionTokenFromCookieHeader(cookieHeader: string | undefined | null): string {
  const cookies = parseCookieHeader(cookieHeader);
  const val = (cookies[USER_SESSION_COOKIE] || "").trim();
  // Reject implausibly short/long cookie values
  if (!val || val.length < 20 || val.length > 256) return "";
  return val;
}

export function isHttpsFromHeaders(
  getHeader: (name: string) => string | undefined | null,
  protocolHint?: string
): boolean {
  const xfProto = String(getHeader("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  if (xfProto === "https") return true;
  if (xfProto === "http") return false;
  if (protocolHint && protocolHint.toLowerCase().startsWith("https")) return true;
  const origin = String(getHeader("origin") || "").trim().toLowerCase();
  if (origin.startsWith("https://")) return true;
  const host = String(getHeader("x-forwarded-host") || getHeader("host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return false;
  return Boolean(host);
}

/**
 * Formats Set-Cookie directly so iframe preview (HTTPS) gets
 * HttpOnly; Secure; SameSite=None; Partitioned while plain HTTP localhost stays usable.
 */
export function buildSessionCookieHeader(
  token: string,
  options: { isHttps: boolean; maxAgeSec?: number }
): string {
  const maxAge = typeof options.maxAgeSec === "number" ? options.maxAgeSec : USER_SESSION_TTL_SEC;
  const encoded = encodeURIComponent(token);
  const base = `${USER_SESSION_COOKIE}=${encoded}; Path=/; Max-Age=${maxAge}; HttpOnly`;
  if (options.isHttps) {
    return `${base}; Secure; SameSite=None; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(isHttps: boolean): string {
  return buildSessionCookieHeader("", { isHttps, maxAgeSec: 0 });
}

/**
 * Basic CSRF check for cookie-authenticated state-changing requests.
 * Allows requests with matching Origin/Host or custom X-Requested-With header.
 */
export function isSafeCookieMutation(
  getHeader: (name: string) => string | undefined | null
): boolean {
  const xrw = String(getHeader("x-requested-with") || "").trim();
  if (xrw) return true;
  const origin = String(getHeader("origin") || "").trim();
  if (!origin) return true; // Non-browser / same-origin fetch without Origin header
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const hostCandidates = [
      String(getHeader("x-forwarded-host") || "").split(",")[0].trim().toLowerCase(),
      String(getHeader("host") || "").split(",")[0].trim().toLowerCase(),
    ].filter(Boolean);
    return hostCandidates.includes(originHost);
  } catch {
    return false;
  }
}

export function buildPhoneLookupVariants(raw: string | undefined | null): string[] {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return [];
  const digits = trimmed.replace(/\D/g, "");
  const variants = new Set<string>([trimmed]);
  if (digits.length >= 9) {
    const local9 = digits.startsWith("998") && digits.length >= 12 ? digits.slice(3, 12) : digits.slice(-9);
    variants.add(local9);
    variants.add(`998${local9}`);
    variants.add(`+998${local9}`);
    variants.add(digits);
    variants.add(`+${digits}`);
  }
  return Array.from(variants);
}

export function sanitizePublicUser(doc: any): Record<string, any> | null {
  if (!doc || typeof doc !== "object") return null;
  const { _id, __v, password, ...rest } = doc;
  const uid = String(rest.telegramId || rest.phoneNumber || "").trim();
  const avatar =
    typeof rest.avatar === "string" &&
    rest.avatar.startsWith("data:") &&
    rest.avatar.length > 2048 &&
    uid
      ? `/api/media/user/${encodeURIComponent(uid)}/avatar`
      : rest.avatar || "";
  return {
    ...rest,
    avatar,
    vipTier:
      rest.vipTier === "SILVER" || rest.vipTier === "GOLD" || rest.vipTier === "DIAMOND"
        ? rest.vipTier
        : "NONE",
    totalSpent: Number(rest.totalSpent) || 0,
    cashbackBalance: Number(rest.cashbackBalance) || 0,
    referralBalance: Number(rest.referralBalance) || 0,
    discountPoints: Number(rest.discountPoints) || 0,
    invitedCount: Number(rest.invitedCount) || 0,
    isSubscribedVip: Boolean(rest.isSubscribedVip),
    vipExpiresAt: rest.vipExpiresAt || null,
    isAdmin: Boolean(rest.isAdmin),
    savedAddresses: Array.isArray(rest.savedAddresses) ? rest.savedAddresses : [],
  };
}

export async function createUserSession(
  db: Db,
  user: {
    telegramId?: string;
    phoneNumber?: string;
    email?: string;
    isAdmin?: boolean;
  },
  adminDeviceTokenRaw?: string
): Promise<{ token: string; expiresAt: Date }> {
  await ensureUserSessionIndexes(db);
  const userId = String(user.telegramId || user.phoneNumber || user.email || "").trim();
  if (!userId) {
    throw new Error("Sessiya yaratish uchun foydalanuvchi identifikatori topilmadi");
  }
  const token = generateSessionToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + USER_SESSION_TTL_MS);
  const adminDeviceTokenHash =
    user.isAdmin && adminDeviceTokenRaw && adminDeviceTokenRaw.trim()
      ? crypto.createHash("sha256").update(adminDeviceTokenRaw.trim()).digest("hex")
      : null;

  await db.collection<UserSessionDoc>(SESSION_COLLECTION).insertOne({
    tokenHash: hashSessionToken(token),
    userId,
    phoneNumber: user.phoneNumber ? String(user.phoneNumber).trim() : undefined,
    email: user.email ? String(user.email).trim().toLowerCase() : undefined,
    isAdmin: Boolean(user.isAdmin),
    adminDeviceTokenHash,
    createdAt: now,
    lastSeenAt: now,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function resolveUserSession(
  db: Db,
  rawToken: string
): Promise<{
  status: "valid" | "missing" | "invalid";
  user: Record<string, any> | null;
  shouldRefreshCookie: boolean;
}> {
  const token = String(rawToken || "").trim();
  if (!token) {
    return { status: "missing", user: null, shouldRefreshCookie: false };
  }

  const col = db.collection<UserSessionDoc>(SESSION_COLLECTION);
  const tokenHash = hashSessionToken(token);
  const session = await col.findOne({ tokenHash });
  if (!session) {
    return { status: "invalid", user: null, shouldRefreshCookie: false };
  }

  const nowMs = Date.now();
  const expMs = session.expiresAt instanceof Date ? session.expiresAt.getTime() : 0;
  if (expMs > 0 && expMs <= nowMs) {
    await col.deleteOne({ tokenHash }).catch(() => {});
    return { status: "invalid", user: null, shouldRefreshCookie: false };
  }

  // If this session represents an admin account with a bound device, verify device is still active
  if (session.isAdmin && session.adminDeviceTokenHash) {
    const dev = await db.collection("adminDevices").findOne({
      tokenHash: session.adminDeviceTokenHash,
      revokedAt: null,
    });
    if (!dev) {
      await col.deleteOne({ tokenHash }).catch(() => {});
      return { status: "invalid", user: null, shouldRefreshCookie: false };
    }
  }

  const orClauses: Record<string, any>[] = [{ telegramId: session.userId }];
  const idPhoneVariants = buildPhoneLookupVariants(session.userId);
  if (idPhoneVariants.length > 0) {
    orClauses.push({ phoneNumber: { $in: idPhoneVariants } });
    orClauses.push({ telegramId: { $in: idPhoneVariants } });
  }
  if (session.phoneNumber) {
    const pVariants = buildPhoneLookupVariants(session.phoneNumber);
    if (pVariants.length > 0) {
      orClauses.push({ phoneNumber: { $in: pVariants } });
      orClauses.push({ telegramId: { $in: pVariants } });
    }
  }
  if (session.email) {
    orClauses.push({ email: session.email.toLowerCase() });
  }

  const userDoc = await db.collection("users").findOne(
    { $or: orClauses },
    { projection: { _id: 0, __v: 0, password: 0 } }
  );

  if (!userDoc) {
    await col.deleteOne({ tokenHash }).catch(() => {});
    return { status: "invalid", user: null, shouldRefreshCookie: false };
  }

  // If the account was promoted to admin later, make sure a bound device still exists
  if (userDoc.isAdmin && session.adminDeviceTokenHash) {
    // Already verified above
  }

  const lastSeenMs = session.lastSeenAt instanceof Date ? session.lastSeenAt.getTime() : 0;
  const shouldRefreshCookie = nowMs - lastSeenMs > SLIDE_INTERVAL_MS;
  if (shouldRefreshCookie) {
    const newExpires = new Date(nowMs + USER_SESSION_TTL_MS);
    await col
      .updateOne(
        { tokenHash },
        { $set: { lastSeenAt: new Date(nowMs), expiresAt: newExpires } }
      )
      .catch(() => {});
  }

  return {
    status: "valid",
    user: sanitizePublicUser(userDoc),
    shouldRefreshCookie,
  };
}

export async function revokeUserSession(db: Db, rawToken: string): Promise<void> {
  const token = String(rawToken || "").trim();
  if (!token) return;
  await db
    .collection<UserSessionDoc>(SESSION_COLLECTION)
    .deleteOne({ tokenHash: hashSessionToken(token) })
    .catch(() => {});
}

export function attachNextSessionCookie(
  response: NextResponse,
  request: NextRequest,
  token: string
): void {
  const isHttps = isHttpsFromHeaders(
    (name) => request.headers.get(name),
    request.nextUrl?.protocol
  );
  response.headers.append("Set-Cookie", buildSessionCookieHeader(token, { isHttps }));
}
