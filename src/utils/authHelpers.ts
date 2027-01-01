export const ADMIN_DEVICE_TOKEN_KEY = 'yuyu_admin_device_token';
export const RECENT_CLIENT_KEY = 'yuyu_recent_client';

export const UZ_REGIONS = [
  'Toshkent shahri',
  'Toshkent viloyati',
  'Samarqand',
  'Buxoro',
  'Andijon',
  "Farg'ona",
  'Namangan',
  'Qashqadaryo',
  'Surxondaryo',
  'Xorazm',
  'Navoiy',
  'Jizzax',
  'Sirdaryo',
  "Qoraqalpog'iston"
];

/**
 * Extracts up to 9 local Uzbekistan subscriber digits from any user input.
 * Accepts formats like "+998 90 123 45 67", "998901234567", "901234567", etc.
 */
export function extractLocalUzDigits(input: string): string {
  let digits = (input || '').replace(/\D/g, '');
  if (digits.startsWith('998')) {
    digits = digits.slice(3);
  }
  return digits.slice(0, 9);
}

/**
 * Formats local Uzbekistan digits into spaced display format: "90 123 45 67"
 */
export function formatLocalUzDigits(localDigits: string): string {
  const d = localDigits.replace(/\D/g, '').slice(0, 9);
  const p1 = d.slice(0, 2);
  const p2 = d.slice(2, 5);
  const p3 = d.slice(5, 7);
  const p4 = d.slice(7, 9);
  return [p1, p2, p3, p4].filter(Boolean).join(' ');
}

/**
 * Formats any phone string into "+998 90 123 45 67"
 */
export function formatFullUzPhone(input: string): string {
  const local = extractLocalUzDigits(input);
  if (!local) return '+998';
  return `+998 ${formatLocalUzDigits(local)}`;
}

/**
 * Normalizes a valid 9-digit local input into "+998901234567" for consistent DB keys.
 */
export function toNormalizedUzPhone(input: string): string {
  const local = extractLocalUzDigits(input);
  if (local.length === 9) {
    return `+998${local}`;
  }
  return (input || '').trim();
}

/**
 * Detects major Uzbekistan mobile operators from the 2-digit prefix.
 */
export function getUzOperatorName(localDigits: string): string | null {
  if (localDigits.length < 2) return null;
  const code = localDigits.slice(0, 2);
  if (code === '90' || code === '91') return 'Beeline';
  if (code === '93' || code === '94' || code === '50') return 'Ucell';
  if (code === '95' || code === '99' || code === '77') return 'Uzmobile';
  if (code === '97' || code === '88') return 'Mobiuz';
  if (code === '33') return 'Humans';
  if (code === '98') return 'Perfectum';
  if (code === '71' || code === '70') return 'Shahar raqami';
  return null;
}

export function getSuggestedDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Mening kompyuterim';
  const ua = navigator.userAgent || '';
  let os = 'Kompyuter';
  if (/Windows/i.test(ua)) os = 'Windows kompyuter';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'Mac kompyuter';
  else if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android qurilma';
  else if (/Linux/i.test(ua)) os = 'Linux kompyuter';

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return browser ? `${os} (${browser})` : os;
}

export const LEGACY_ADMIN_TOKEN_KEY = 'admin_token';

export function readStoredAdminDeviceToken(): string {
  try {
    return (
      localStorage.getItem(ADMIN_DEVICE_TOKEN_KEY) ||
      localStorage.getItem(LEGACY_ADMIN_TOKEN_KEY) ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

export function writeStoredAdminDeviceToken(token: string) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_DEVICE_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_DEVICE_TOKEN_KEY);
      localStorage.removeItem(LEGACY_ADMIN_TOKEN_KEY);
    }
  } catch {}
}

export interface RecentClientProfile {
  username: string;
  phoneNumber: string;
}

export function readRecentClient(): RecentClientProfile | null {
  try {
    const raw = localStorage.getItem(RECENT_CLIENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.phoneNumber && parsed?.username) {
      return { username: String(parsed.username), phoneNumber: String(parsed.phoneNumber) };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeRecentClient(profile: RecentClientProfile | null) {
  try {
    if (profile) {
      localStorage.setItem(RECENT_CLIENT_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(RECENT_CLIENT_KEY);
    }
  } catch {}
}

export const SESSION_ID_KEY = 'yuyu_shop_session_id';
export const LEGACY_SESSION_ID_KEY = 'ruslan_shop_session_id';
export const CACHED_USER_KEY = 'yuyu_shop_cached_user';
export const LAST_VIEW_KEY = 'yuyu_shop_last_view';

const RESTORABLE_VIEWS = new Set([
  'home',
  'catalog',
  'orders',
  'profile',
  'tayyor_bozor',
  'find_product',
  'auction',
  'admin_orders',
  'admin_products',
  'admin_banners',
  'admin_users',
  'admin_promo',
  'admin_support',
  'admin_custom_requests',
  'admin_access',
  'admin_security',
  'admin_auctions',
  'admin_seller_payouts',
  'admin_tayyor_bozor',
  'admin_affiliates'
]);

function buildComparableIdentitySet(value: string | undefined | null): Set<string> {
  const out = new Set<string>();
  const trimmed = String(value || '').trim();
  if (!trimmed) return out;
  out.add(trimmed);
  out.add(trimmed.toLowerCase());
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 9) {
    const local9 =
      digits.startsWith('998') && digits.length >= 12 ? digits.slice(3, 12) : digits.slice(-9);
    out.add(local9);
    out.add(`998${local9}`);
    out.add(`+998${local9}`);
    out.add(digits);
    out.add(`+${digits}`);
  }
  return out;
}

export function getCanonicalUserId(
  user: { telegramId?: string; phoneNumber?: string; email?: string } | null | undefined
): string {
  if (!user) return '';
  return String(user.telegramId || user.phoneNumber || user.email || '').trim();
}

export function matchesUserIdentity(
  user:
    | { telegramId?: string; phoneNumber?: string; email?: string; googleId?: string }
    | null
    | undefined,
  identifier: string | undefined | null
): boolean {
  if (!user || !identifier) return false;
  const target = buildComparableIdentitySet(identifier);
  if (target.size === 0) return false;
  const userCandidates = [
    user.telegramId,
    user.phoneNumber,
    user.email,
    user.googleId ? `google_${user.googleId}` : '',
    user.googleId
  ];
  for (const cand of userCandidates) {
    const candSet = buildComparableIdentitySet(cand);
    for (const v of candSet) {
      if (target.has(v)) return true;
    }
  }
  return false;
}

export function readStoredSessionId(): string {
  try {
    return (
      localStorage.getItem(SESSION_ID_KEY) ||
      localStorage.getItem(LEGACY_SESSION_ID_KEY) ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

export function persistCachedSessionUser<
  T extends { telegramId?: string; phoneNumber?: string; email?: string }
>(user: T | null | undefined): void {
  if (!user || typeof user !== 'object') return;
  const canonicalId = getCanonicalUserId(user);
  if (!canonicalId) return;
  try {
    const clone: Record<string, unknown> = { ...(user as Record<string, unknown>) };
    delete clone.password;
    delete clone._id;
    delete clone.__v;
    localStorage.setItem(SESSION_ID_KEY, canonicalId);
    localStorage.setItem(CACHED_USER_KEY, JSON.stringify(clone));
  } catch {}
}

export function readCachedSessionUser<
  T extends { telegramId?: string; phoneNumber?: string; email?: string; googleId?: string }
>(): T | null {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const sessionId = readStoredSessionId();
    if (!sessionId) {
      const fallbackId = getCanonicalUserId(parsed);
      if (!fallbackId) return null;
      return parsed as T;
    }
    if (matchesUserIdentity(parsed, sessionId)) {
      return parsed as T;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearCachedSessionUser(): void {
  try {
    localStorage.removeItem(SESSION_ID_KEY);
    localStorage.removeItem(LEGACY_SESSION_ID_KEY);
    localStorage.removeItem(CACHED_USER_KEY);
    localStorage.removeItem(LAST_VIEW_KEY);
  } catch {}
}

export function writeLastSafeView(view: string): void {
  if (!RESTORABLE_VIEWS.has(view)) return;
  try {
    localStorage.setItem(LAST_VIEW_KEY, view);
  } catch {}
}

export function readLastSafeView(): string | null {
  try {
    const saved = (localStorage.getItem(LAST_VIEW_KEY) || '').trim();
    if (saved && RESTORABLE_VIEWS.has(saved)) {
      return saved;
    }
    return null;
  } catch {
    return null;
  }
}

