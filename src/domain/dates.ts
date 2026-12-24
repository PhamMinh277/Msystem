const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export function parseDateKey(value: string): DateParts | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;

  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isDateKey(value: unknown): value is string {
  return typeof value === "string" && parseDateKey(value) !== null;
}

export function dateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function localDateKey(date = new Date()): string {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function fromDateKey(value: string): Date {
  const parts = parseDateKey(value);
  if (!parts) throw new RangeError(`Ngày không hợp lệ: ${value}`);
  const result = new Date(0);
  result.setHours(0, 0, 0, 0);
  result.setFullYear(parts.year, parts.month - 1, parts.day);
  return result;
}

export function daysInMonth(year: number, month: number): number {
  const result = new Date(0);
  result.setHours(0, 0, 0, 0);
  result.setFullYear(year, month, 0);
  return result.getDate();
}

export function addDays(value: string, amount: number): string {
  const result = fromDateKey(value);
  result.setDate(result.getDate() + amount);
  return localDateKey(result);
}

export function addMonths(value: string, amount: number): string {
  const parts = parseDateKey(value);
  if (!parts) throw new RangeError(`Ngày không hợp lệ: ${value}`);
  const monthIndex = parts.year * 12 + parts.month - 1 + amount;
  const year = Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return dateKey(year, month, Math.min(parts.day, daysInMonth(year, month)));
}

export function addYears(value: string, amount: number): string {
  const parts = parseDateKey(value);
  if (!parts) throw new RangeError(`Ngày không hợp lệ: ${value}`);
  const year = parts.year + amount;
  return dateKey(year, parts.month, Math.min(parts.day, daysInMonth(year, parts.month)));
}

export function daysBetween(start: string, end: string): number {
  const a = parseDateKey(start);
  const b = parseDateKey(end);
  if (!a || !b) throw new RangeError("Không thể tính khoảng cách với ngày không hợp lệ.");
  return ordinal(b) - ordinal(a);
}

function ordinal(parts: DateParts): number {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return Math.floor(date.getTime() / 86_400_000);
}

export function monthGrid(date: string): string[] {
  const parts = parseDateKey(date);
  if (!parts) throw new RangeError(`Ngày không hợp lệ: ${date}`);
  const first = fromDateKey(dateKey(parts.year, parts.month, 1));
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = addDays(dateKey(parts.year, parts.month, 1), -mondayOffset);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" },
): string {
  return new Intl.DateTimeFormat("vi-VN", options).format(fromDateKey(value));
}

export function formatTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  const localTime = new Date(2000, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(localTime);
}
