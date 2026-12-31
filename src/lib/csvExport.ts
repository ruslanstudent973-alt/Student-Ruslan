/**
 * Builds an Excel-compatible UTF-8 BOM CSV string with formula neutralization
 * so spreadsheet tools never execute untrusted strings beginning with =, +, -, @, \t, or \r.
 */
export function escapeCsvCell(raw: unknown): string {
  let str = raw === null || raw === undefined ? "" : String(raw);
  str = str.replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",;]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  // UTF-8 BOM ensures Excel opens Uzbek characters cleanly without mojibake
  return `\uFEFF${[headerLine, ...bodyLines].join("\r\n")}`;
}

export function getTashkentDayKey(date = new Date()): string {
  // Asia/Tashkent is permanently UTC+5
  const shifted = new Date(date.getTime() + 5 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function getPreviousDayKey(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  return dt.toISOString().slice(0, 10);
}

// Special non-cash discount currency: 1 Skidka ball = 100 so'm discount (VIP only, never withdrawable cash)
export const SKIDKA_POINT_VALUE_UZS = 100;

export const DAILY_BONUS_SCHEDULE = [
  { day: 1, amount: 10, label: "1-kun" },
  { day: 2, amount: 15, label: "2-kun" },
  { day: 3, amount: 20, label: "3-kun" },
  { day: 4, amount: 25, label: "4-kun" },
  { day: 5, amount: 30, label: "5-kun" },
  { day: 6, amount: 40, label: "6-kun" },
  { day: 7, amount: 60, label: "7-kun" },
] as const;
