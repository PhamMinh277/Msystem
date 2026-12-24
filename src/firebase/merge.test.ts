import { describe, expect, it } from "vitest";
import { mergeCloudRecords, type CloudRecord } from "./merge";

interface Entry {
  id: string;
  title: string;
  updatedAt?: number;
}

describe("first-sync record merge", () => {
  it("keeps unrelated local and cloud records", () => {
    const remote: CloudRecord<Entry>[] = [
      { id: "cloud", item: { id: "cloud", title: "From cloud", updatedAt: 4 }, updatedAt: 4, deleted: false },
    ];
    const result = mergeCloudRecords(remote, [{ id: "local", title: "On device" }], {});
    expect(result.map((record) => record.id).sort()).toEqual(["cloud", "local"]);
  });

  it("uses the more recently updated record for matching IDs", () => {
    const remote: CloudRecord<Entry>[] = [
      { id: "same", item: { id: "same", title: "Cloud edit", updatedAt: 20 }, updatedAt: 20, deleted: false },
    ];
    const result = mergeCloudRecords(remote, [{ id: "same", title: "Local edit", updatedAt: 10 }], {});
    expect(result).toEqual(remote);
  });

  it("preserves newer deletion tombstones and lets newer edits restore a record", () => {
    const remote: CloudRecord<Entry>[] = [
      { id: "deleted", item: { id: "deleted", title: "Old copy" }, updatedAt: 2, deleted: false },
      { id: "restored", item: null, updatedAt: 2, deleted: true },
    ];
    const result = mergeCloudRecords(remote, [{ id: "restored", title: "New edit", updatedAt: 3 }], { deleted: 4 });
    expect(result).toEqual([
      { id: "deleted", item: null, updatedAt: 4, deleted: true },
      { id: "restored", item: { id: "restored", title: "New edit", updatedAt: 3 }, updatedAt: 3, deleted: false },
    ]);
  });

  it("prefers local legacy records when both copies lack timestamps", () => {
    const remote: CloudRecord<Entry>[] = [
      { id: "same", item: { id: "same", title: "Cloud" }, updatedAt: 0, deleted: false },
    ];
    expect(mergeCloudRecords(remote, [{ id: "same", title: "Legacy local" }], {})[0].item?.title).toBe("Legacy local");
  });
});
