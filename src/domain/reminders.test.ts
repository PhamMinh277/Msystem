import { describe, expect, it } from "vitest";
import { findDueReminders, findUpcomingReminders, reminderDueAt } from "./reminders";
import type { Schedule } from "./types";

const schedule: Schedule = {
  id: "reminder",
  title: "Hẹn",
  notes: "",
  kind: "event",
  startDate: "2025-01-01",
  startTime: "00:10",
  endTime: "00:30",
  repeat: "none",
  reminderMinutes: 15,
  completedDates: [],
};

describe("local-time reminders", () => {
  it("uses the device's local wall clock and crosses midnight correctly", () => {
    const due = reminderDueAt(schedule, "2025-01-01");
    expect(due).not.toBeNull();
    expect(due!.getFullYear()).toBe(2024);
    expect(due!.getMonth()).toBe(11);
    expect(due!.getDate()).toBe(31);
    expect(due!.getHours()).toBe(23);
    expect(due!.getMinutes()).toBe(55);
  });

  it("returns no notification time when reminders are disabled", () => {
    expect(reminderDueAt({ ...schedule, reminderMinutes: null }, "2025-01-01")).toBeNull();
  });

  it("finds a next-day occurrence whose reminder is due before midnight", () => {
    const now = new Date(2024, 11, 31, 23, 58);
    const due = findDueReminders([schedule], now);

    expect(due).toHaveLength(1);
    expect(due[0].occurrenceDate).toBe("2025-01-01");
  });

  it("does not remind for a completed occurrence or a reminder outside the grace window", () => {
    const completed = { ...schedule, completedDates: ["2025-01-01"] };
    const tooLate = new Date(2025, 0, 1, 0, 2);

    expect(findDueReminders([completed, schedule], tooLate)).toHaveLength(0);
  });

  it("finds upcoming reminders within the next 24 hours", () => {
    const futureSchedule: Schedule = {
      ...schedule,
      startTime: "14:00",
      reminderMinutes: 30,
    };
    const now = new Date(2025, 0, 1, 10, 0);
    const upcoming = findUpcomingReminders([futureSchedule], now);

    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].schedule.title).toBe("Hẹn");
  });

  it("returns no upcoming reminders when reminders are disabled", () => {
    const now = new Date(2025, 0, 1, 10, 0);
    const upcoming = findUpcomingReminders([{ ...schedule, reminderMinutes: null }], now);

    expect(upcoming).toHaveLength(0);
  });

  it("returns no upcoming reminders for past occurrences", () => {
    const now = new Date(2025, 0, 1, 23, 59);
    const upcoming = findUpcomingReminders([schedule], now);

    expect(upcoming).toHaveLength(0);
  });
});
