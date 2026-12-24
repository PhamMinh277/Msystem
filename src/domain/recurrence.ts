import { daysBetween, parseDateKey } from "./dates";
import type { RepeatRule, Schedule } from "./types";

export function occursOnDate(schedule: Schedule, date: string): boolean {
  if (date < schedule.startDate) return false;
  if (schedule.repeat === "none") return date === schedule.startDate;

  const start = parseDateKey(schedule.startDate);
  const target = parseDateKey(date);
  if (!start || !target) return false;

  switch (schedule.repeat) {
    case "daily":
      return true;
    case "weekly":
      return daysBetween(schedule.startDate, date) % 7 === 0;
    case "monthly": {
      const monthDifference = (target.year - start.year) * 12 + target.month - start.month;
      return monthDifference >= 0 && target.day === Math.min(start.day, daysInMonth(target.year, target.month));
    }
    case "yearly":
      return target.month === start.month && target.day === Math.min(start.day, daysInMonth(target.year, target.month));
    default:
      return false;
  }
}

export function recurrenceLabel(rule: RepeatRule): string {
  switch (rule) {
    case "daily":
      return "Hằng ngày";
    case "weekly":
      return "Hằng tuần";
    case "monthly":
      return "Hằng tháng";
    case "yearly":
      return "Hằng năm";
    default:
      return "Không lặp";
  }
}

function daysInMonth(year: number, month: number): number {
  const end = new Date(0);
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCFullYear(year, month, 0);
  return end.getUTCDate();
}
