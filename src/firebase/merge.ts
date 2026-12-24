export interface CloudRecord<T> {
  id: string;
  item: T | null;
  updatedAt: number;
  deleted: boolean;
}

export function mergeCloudRecords<T extends { id: string; updatedAt?: number }>(
  remoteRecords: CloudRecord<T>[],
  localItems: T[],
  localTombstones: Record<string, number>,
): CloudRecord<T>[] {
  const merged = new Map(remoteRecords.map((record) => [record.id, record]));

  for (const item of localItems) {
    const updatedAt = isTimestamp(item.updatedAt) ? item.updatedAt : 0;
    const current = merged.get(item.id);
    if (!current || updatedAt >= current.updatedAt) {
      merged.set(item.id, { id: item.id, item, updatedAt, deleted: false });
    }
  }

  for (const [id, updatedAt] of Object.entries(localTombstones)) {
    const current = merged.get(id);
    if (!current || updatedAt >= current.updatedAt) {
      merged.set(id, { id, item: null, updatedAt, deleted: true });
    }
  }
  return [...merged.values()];
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
