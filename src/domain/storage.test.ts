import { beforeEach, describe, expect, it } from "vitest";
import { DATA_VERSION, STORAGE_KEY, loadSchedules, saveSchedules } from "./storage";
import type { Schedule } from "./types";

const schedule: Schedule = {
  id: "one",
  title: "Đọc sách",
  notes: "",
  kind: "task",
  startDate: "2025-01-31",
  startTime: "08:00",
  endTime: "08:30",
  repeat: "none",
  reminderMinutes: null,
  completedDates: [],
};

describe("versioned local schedule storage", () => {
  beforeEach(() => localStorage.clear());

  it("loads an empty versioned store and round-trips schedules", () => {
    expect(loadSchedules(localStorage)).toEqual({ ok: true, schedules: [] });
    expect(saveSchedules(localStorage, [schedule])).toBeNull();
    expect(loadSchedules(localStorage)).toEqual({ ok: true, schedules: [schedule] });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(DATA_VERSION);
  });

  it("preserves malformed or unsupported data and returns a recoverable error", () => {
    const raw = "{broken";
    localStorage.setItem(STORAGE_KEY, raw);
    expect(loadSchedules(localStorage)).toMatchObject({ ok: false, raw });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it("rejects a schedule with an invalid date rather than silently dropping it", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: DATA_VERSION, schedules: [{ ...schedule, startDate: "2025-02-30" }] }),
    );
    expect(loadSchedules(localStorage).ok).toBe(false);
  });
});
