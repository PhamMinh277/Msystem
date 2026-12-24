import { describe, expect, it } from "vitest";
import { addDays, addMonths, addYears, daysBetween, monthGrid, parseDateKey } from "./dates";

describe("calendar date helpers", () => {
  it("validates calendar dates and leap days", () => {
    expect(parseDateKey("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseDateKey("2025-02-29")).toBeNull();
    expect(parseDateKey("2024-13-01")).toBeNull();
  });

  it("moves through month and year boundaries without UTC date drift", () => {
    expect(addDays("2024-12-31", 1)).toBe("2025-01-01");
    expect(addDays("2025-03-01", -1)).toBe("2025-02-28");
    expect(daysBetween("2024-12-31", "2025-01-01")).toBe(1);
  });

  it("constrains month and year transitions at month end", () => {
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2024-01-31", 2)).toBe("2024-03-31");
    expect(addYears("2024-02-29", 1)).toBe("2025-02-28");
  });

  it("builds a Monday-first six-week month grid", () => {
    const grid = monthGrid("2025-06-15");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2025-05-26");
    expect(grid[6]).toBe("2025-06-01");
    expect(grid[41]).toBe("2025-07-06");
  });
});
