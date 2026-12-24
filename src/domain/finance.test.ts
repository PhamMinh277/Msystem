import { beforeEach, describe, expect, it } from "vitest";
import { FINANCE_STORAGE_KEY, loadFinance, saveFinance, summarizeFinance, type FinanceEntry } from "./finance";

const entries: FinanceEntry[] = [
  { id: "in-1", title: "Lương", amount: 12_000_000, kind: "income", category: "Lương", date: "2025-03-01" },
  { id: "out-1", title: "Tiền nhà", amount: 4_000_000, kind: "expense", category: "Nhà ở", date: "2025-03-02" },
  { id: "out-2", title: "Ăn uống", amount: 100_000, kind: "expense", category: "Ăn uống", date: "2025-02-28" },
];

describe("manual finance data", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips validated entries without losing the source record", () => {
    expect(saveFinance(localStorage, entries)).toBeNull();
    expect(loadFinance(localStorage)).toEqual({ ok: true, entries });
    expect(JSON.parse(localStorage.getItem(FINANCE_STORAGE_KEY)!).entries).toHaveLength(3);
  });

  it("keeps malformed data available for recovery", () => {
    const raw = "{broken";
    localStorage.setItem(FINANCE_STORAGE_KEY, raw);
    expect(loadFinance(localStorage)).toMatchObject({ ok: false, raw });
    expect(localStorage.getItem(FINANCE_STORAGE_KEY)).toBe(raw);
  });

  it("summarizes only the selected month and returns a net balance", () => {
    expect(summarizeFinance(entries, "2025-03")).toEqual({
      income: 12_000_000,
      expense: 4_000_000,
      balance: 8_000_000,
    });
  });
});
