import { collection, doc, getDocs, getFirestore, writeBatch } from "firebase/firestore";
import { firebaseApp } from "./client";
import { isFinanceEntry, type FinanceEntry } from "../domain/finance";
import { isSchedule } from "../domain/storage";
import type { Schedule } from "../domain/types";
import { mergeCloudRecords, type CloudRecord } from "./merge";

const firestore = firebaseApp ? getFirestore(firebaseApp) : null;
type Tombstones = Record<string, number>;

export async function syncSchedules(uid: string, localItems: Schedule[], localTombstones: Tombstones) {
  return syncCollection(uid, "schedules", localItems, localTombstones, isSchedule);
}

export async function syncFinance(uid: string, localItems: FinanceEntry[], localTombstones: Tombstones) {
  return syncCollection(uid, "transactions", localItems, localTombstones, isFinanceEntry);
}

async function syncCollection<T extends { id: string; updatedAt?: number }>(
  uid: string,
  collectionName: "schedules" | "transactions",
  localItems: T[],
  localTombstones: Tombstones,
  validate: (value: unknown) => value is T,
): Promise<{ items: T[]; tombstones: Tombstones }> {
  if (!firestore) throw new Error("Firebase Firestore chưa được cấu hình.");

  const target = collection(firestore, "users", uid, collectionName);
  const snapshot = await getDocs(target);
  const remoteRecords: CloudRecord<T>[] = [];

  for (const document of snapshot.docs) {
    const data = document.data();
    const item = { ...data, id: document.id };
    if (data.deleted === true && isTimestamp(data.updatedAt)) {
      remoteRecords.push({ id: document.id, item: null, updatedAt: data.updatedAt, deleted: true });
    } else if (data.deleted === false && validate(item)) {
      remoteRecords.push({
        id: document.id,
        item,
        updatedAt: isTimestamp(data.updatedAt) ? data.updatedAt : 0,
        deleted: false,
      });
    } else {
      throw new Error("Một tài liệu Firestore không đúng định dạng; dữ liệu chưa được đồng bộ.");
    }
  }

  const records = mergeCloudRecords(remoteRecords, localItems, localTombstones);
  for (let offset = 0; offset < records.length; offset += 400) {
    const batch = writeBatch(firestore);
    for (const record of records.slice(offset, offset + 400)) {
      const reference = doc(target, record.id);
      if (record.deleted) {
        batch.set(reference, { deleted: true, updatedAt: record.updatedAt });
      } else if (record.item) {
        batch.set(reference, { ...record.item, deleted: false, updatedAt: record.updatedAt });
      }
    }
    await batch.commit();
  }

  const items: T[] = [];
  const tombstones: Tombstones = {};
  for (const record of records) {
    if (record.deleted) tombstones[record.id] = record.updatedAt;
    else if (record.item) items.push(record.item);
  }
  return { items, tombstones };
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
