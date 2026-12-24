import { describe, expect, it } from "vitest";
import { occursOnDate } from "./recurrence";
import type { Schedule } from "./types";

const schedule: Schedule = {
  id: "sample",
  title: "Lặp thử",
  notes: "",
  kind: "task",
  startDate: "2024-01-31",
  startTime: "09:00",
  endTime: "10:00",
  repeat: "monthly",
  reminderMinutes: null,
  completedDates: [],
};

describe("recurring schedules", () => {
  it("constrains monthly occurrences to the last day of shorter months", () => {
    expect(occursOnDate(schedule, "2024-02-29")).toBe(true);
    expect(occursOnDate(schedule, "2024-03-31")).toBe(true);
    expect(occursOnDate(schedule, "2024-03-30")).toBe(false);
    expect(occursOnDate(schedule, "2024-01-30")).toBe(false);
  });

  it("keeps yearly leap-day schedules on February's final day in common years", () => {
    expect(occursOnDate({ ...schedule, startDate: "2024-02-29", repeat: "yearly" }, "2025-02-28")).toBe(true);
    expect(occursOnDate({ ...schedule, startDate: "2024-02-29", repeat: "yearly" }, "2025-03-01")).toBe(false);
  });

  it("matches weekly cadence across year boundaries", () => {
    const weekly = { ...schedule, startDate: "2024-12-30", repeat: "weekly" as const };
    expect(occursOnDate(weekly, "2025-01-06")).toBe(true);
    expect(occursOnDate(weekly, "2025-01-05")).toBe(false);
  });
});
