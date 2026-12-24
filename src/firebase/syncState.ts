type Tombstones = Record<string, number>;

export function loadTombstones(storage: Storage, key: string): { ok: true; value: Tombstones } | { ok: false; message: string } {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { ok: false, message: "Không thể đọc trạng thái đồng bộ trong bộ nhớ trình duyệt." };
  }
  if (raw === null) return { ok: true, value: {} };

  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, message: "Trạng thái đồng bộ bị lỗi định dạng; dữ liệu gốc chưa bị ghi đè." };
    }
    const entries = Object.entries(data);
    if (!entries.every(([id, value]) => id.length > 0 && isTimestamp(value))) {
      return { ok: false, message: "Trạng thái đồng bộ bị lỗi định dạng; dữ liệu gốc chưa bị ghi đè." };
    }
    return { ok: true, value: data as Tombstones };
  } catch {
    return { ok: false, message: "Không thể đọc trạng thái đồng bộ; dữ liệu gốc chưa bị ghi đè." };
  }
}

export function saveTombstones(storage: Storage, key: string, value: Tombstones): string | null {
  try {
    storage.setItem(key, JSON.stringify(value));
    return null;
  } catch {
    return "Không thể lưu trạng thái xóa để đồng bộ an toàn.";
  }
}

export function readCloudSyncEnabled(storage: Storage, uid: string): { ok: true; enabled: boolean } | { ok: false; message: string } {
  try {
    return { ok: true, enabled: storage.getItem(`msystem:cloud-sync:v1:${uid}`) === "enabled" };
  } catch {
    return { ok: false, message: "Không thể đọc lựa chọn đồng bộ trên thiết bị này." };
  }
}

export function enableCloudSync(storage: Storage, uid: string): string | null {
  try {
    storage.setItem(`msystem:cloud-sync:v1:${uid}`, "enabled");
    return null;
  } catch {
    return "Không thể lưu lựa chọn đồng bộ trên thiết bị này.";
  }
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
