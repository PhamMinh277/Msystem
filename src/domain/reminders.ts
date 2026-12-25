import { addDays, fromDateKey, localDateKey } from "./dates";
import { occursOnDate } from "./recurrence";
import type { Schedule } from "./types";

export interface DueReminder {
  schedule: Schedule;
  occurrenceDate: string;
  dueAt: Date;
}

export function reminderDueAt(schedule: Schedule, occurrenceDate: string): Date | null {
  if (schedule.reminderMinutes === null) return null;
  const [hours, minutes] = schedule.startTime.split(":").map(Number);
  const due = fromDateKey(occurrenceDate);
  due.setHours(hours, minutes, 0, 0);
  due.setMinutes(due.getMinutes() - schedule.reminderMinutes);
  return due;
}

export function findDueReminders(schedules: Schedule[], now: Date): DueReminder[] {
  const today = localDateKey(now);
  const occurrenceDates = [today, addDays(today, 1)];
  const dueReminders: DueReminder[] = [];

  for (const schedule of schedules) {
    if (schedule.reminderMinutes === null) continue;

    for (const occurrenceDate of occurrenceDates) {
      if (schedule.completedDates.includes(occurrenceDate) || !occursOnDate(schedule, occurrenceDate)) continue;
      const dueAt = reminderDueAt(schedule, occurrenceDate);
      if (!dueAt || now.getTime() < dueAt.getTime() || now.getTime() - dueAt.getTime() >= 5 * 60_000) continue;
      dueReminders.push({ schedule, occurrenceDate, dueAt });
    }
  }

  return dueReminders;
}

export function findUpcomingReminders(schedules: Schedule[], now: Date): DueReminder[] {
  const today = localDateKey(now);
  const occurrenceDates = [today, addDays(today, 1)];
  const upcomingReminders: DueReminder[] = [];

  for (const schedule of schedules) {
    if (schedule.reminderMinutes === null) continue;

    for (const occurrenceDate of occurrenceDates) {
      if (schedule.completedDates.includes(occurrenceDate) || !occursOnDate(schedule, occurrenceDate)) continue;
      const dueAt = reminderDueAt(schedule, occurrenceDate);
      if (!dueAt) continue;
      const diff = dueAt.getTime() - now.getTime();
      if (diff <= 0 || diff > 24 * 60 * 60_000) continue;
      upcomingReminders.push({ schedule, occurrenceDate, dueAt });
    }
  }

  return upcomingReminders.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}
