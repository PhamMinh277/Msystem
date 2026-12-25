import { decryptLocal, encryptLocal } from "../security/crypto";

export type FinanceKind = "income" | "expense";

export interface FinanceEntry {
  id: string;
  title: string;
  amount: number;
  kind: FinanceKind;
  category: string;
  date: string;
  updatedAt?: number;
}

export interface FinanceSummary {
  income: number;
  expense: number;
  balance: number;
}

export const FINANCE_STORAGE_KEY = "msystem:finance:v1";
export const FINANCE_DATA_VERSION = 1;

export type FinanceLoadResult =
  | { ok: true; entries: FinanceEntry[] }
  | { ok: false; message: string; raw: string | null };

export function loadFinance(storage: Storage): FinanceLoadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(FINANCE_STORAGE_KEY);
  } catch {
    return { ok: false, message: "Không thể đọc dữ liệu tài chính trong trình duyệt.", raw: null };
  }
  if (raw === null) return { ok: true, entries: [] };

  const decrypted = decryptLocal(raw);
  const payload = decrypted ?? raw;
  if (!payload) return { ok: true, entries: [] };

  try {
    const data: unknown = JSON.parse(payload);
    if (!isRecord(data) || data.version !== FINANCE_DATA_VERSION || !Array.isArray(data.entries)) {
      return { ok: false, message: "Dữ liệu tài chính không đúng phiên bản. Bản gốc vẫn được giữ nguyên.", raw: payload };
    }
    if (!data.entries.every(isFinanceEntry)) {
      return { ok: false, message: "Một số giao dịch bị lỗi định dạng. Bản gốc vẫn được giữ để khôi phục.", raw: payload };
    }
    return { ok: true, entries: data.entries };
  } catch {
    return { ok: false, message: "Không thể đọc dữ liệu tài chính (JSON bị lỗi). Bản gốc vẫn được giữ.", raw: payload };
  }
}

export function saveFinance(storage: Storage, entries: FinanceEntry[]): string | null {
  try {
    const payload = JSON.stringify({ version: FINANCE_DATA_VERSION, entries });
    storage.setItem(FINANCE_STORAGE_KEY, encryptLocal(payload));
    return null;
  } catch {
    return "Không lưu được dữ liệu tài chính vào bộ nhớ trình duyệt.";
  }
}

export function isFinanceEntry(value: unknown): value is FinanceEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    (value.updatedAt === undefined || (typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt))) &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    typeof value.amount === "number" &&
    Number.isSafeInteger(value.amount) &&
    value.amount > 0 &&
    (value.kind === "income" || value.kind === "expense") &&
    typeof value.category === "string" &&
    value.category.trim().length > 0 &&
    isDateKey(value.date) &&
    (value.updatedAt === undefined || (typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt)))
  );
}

export function summarizeFinance(entries: FinanceEntry[], month: string): FinanceSummary {
  const monthEntries = entries.filter((entry) => entry.date.startsWith(`${month}-`));
  const income = monthEntries
    .filter((entry) => entry.kind === "income")
    .reduce((sum, entry) => sum + entry.amount, 0);
  const expense = monthEntries
    .filter((entry) => entry.kind === "expense")
    .reduce((sum, entry) => sum + entry.amount, 0);
  return { income, expense, balance: income - expense };
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
