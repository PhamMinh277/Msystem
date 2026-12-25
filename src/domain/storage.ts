import { isDateKey } from "./dates";
import type { RepeatRule, Schedule, ScheduleKind } from "./types";
import { decryptLocal, encryptLocal } from "../security/crypto";

export const STORAGE_KEY = "nhip:schedules:v1";
export const DATA_VERSION = 1;

export type LoadResult =
  | { ok: true; schedules: Schedule[] }
  | { ok: false; message: string; raw: string | null };

const repeatRules: RepeatRule[] = ["none", "daily", "weekly", "monthly", "yearly"];
const scheduleKinds: ScheduleKind[] = ["task", "event"];

export function loadSchedules(storage: Storage): LoadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, message: "Không thể đọc bộ nhớ trình duyệt. Hãy kiểm tra quyền lưu trữ của trang.", raw: null };
  }
  if (raw === null) return { ok: true, schedules: [] };

  const decrypted = decryptLocal(raw);
  const payload = decrypted ?? raw;
  if (!payload) return { ok: true, schedules: [] };

  try {
    const data: unknown = JSON.parse(payload);
    if (!isRecord(data) || data.version !== DATA_VERSION || !Array.isArray(data.schedules)) {
      return { ok: false, message: "Dữ liệu lịch không đúng phiên bản hoặc cấu trúc. Hãy tải bản sao trước khi khôi phục.", raw: payload };
    }
    if (!data.schedules.every(isSchedule)) {
      return { ok: false, message: "Một số lịch bị lỗi định dạng. Dữ liệu cũ vẫn được giữ nguyên để bạn khôi phục.", raw: payload };
    }
    return { ok: true, schedules: data.schedules };
  } catch {
    return { ok: false, message: "Không thể đọc dữ liệu lịch (JSON bị lỗi). Bản gốc vẫn được giữ để bạn tải xuống.", raw: payload };
  }
}

export function saveSchedules(storage: Storage, schedules: Schedule[]): string | null {
  try {
    const payload = JSON.stringify({ version: DATA_VERSION, schedules });
    storage.setItem(STORAGE_KEY, encryptLocal(payload));
    return null;
  } catch {
    return "Không lưu được vào bộ nhớ trình duyệt. Hãy kiểm tra dung lượng hoặc quyền lưu trữ.";
  }
}

export function clearSchedules(storage: Storage): string | null {
  try {
    storage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    return "Không thể xóa dữ liệu trong bộ nhớ trình duyệt.";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSchedule(value: unknown): value is Schedule {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    (value.updatedAt === undefined || (typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt))) &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    typeof value.notes === "string" &&
    typeof value.kind === "string" &&
    scheduleKinds.includes(value.kind as ScheduleKind) &&
    isDateKey(value.startDate) &&
    isTime(value.startTime) &&
    isTime(value.endTime) &&
    typeof value.repeat === "string" &&
    repeatRules.includes(value.repeat as RepeatRule) &&
    (value.reminderMinutes === null ||
      (typeof value.reminderMinutes === "number" && [0, 5, 15, 30, 60].includes(value.reminderMinutes))) &&
    Array.isArray(value.completedDates) &&
    value.completedDates.every(isDateKey)
  );
}

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
