export type ScheduleKind = "task" | "event";
export type RepeatRule = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface Schedule {
  id: string;
  updatedAt?: number;
  title: string;
  notes: string;
  kind: ScheduleKind;
  startDate: string;
  startTime: string;
  endTime: string;
  repeat: RepeatRule;
  reminderMinutes: number | null;
  completedDates: string[];
}

export interface ScheduleDraft {
  title: string;
  notes: string;
  kind: ScheduleKind;
  startDate: string;
  startTime: string;
  endTime: string;
  repeat: RepeatRule;
  reminderMinutes: number | null;
}

export type CalendarView = "day" | "month" | "year";
