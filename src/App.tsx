import { useEffect, useMemo, useRef, useState } from "react";
import AmbientBackground from "./components/AmbientBackground";
import FinancePage from "./components/FinancePage";
import NewsPage from "./components/NewsPage";
import OverviewPage from "./components/OverviewPage";
import ScheduleDialog from "./components/ScheduleDialog";
import { addDays, addMonths, addYears, dateKey, formatDate, formatTime, localDateKey, monthGrid, parseDateKey } from "./domain/dates";
import { loadFinance, saveFinance, summarizeFinance, type FinanceEntry } from "./domain/finance";
import { occursOnDate, recurrenceLabel } from "./domain/recurrence";
import { clearSchedules, loadSchedules, saveSchedules, type LoadResult } from "./domain/storage";
import { findDueReminders } from "./domain/reminders";
import type { CalendarView, Schedule, ScheduleDraft } from "./domain/types";
import {
  enableCloudSync,
  loadTombstones,
  readCloudSyncEnabled,
  saveTombstones,
} from "./firebase/syncState";
import { firebaseConfigured } from "./firebase/client";
import type { User } from "firebase/auth";
import type { AuthProviderName } from "./firebase/auth";

type Toast = { id: string; title: string; date: string; message?: string };
type AppSection = "overview" | "news" | "schedule" | "finance";
const SCHEDULE_TOMBSTONES_KEY = "msystem:schedules:deleted:v1";
const FINANCE_TOMBSTONES_KEY = "msystem:finance:deleted:v1";

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `msystem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function todayDate(): string {
  return localDateKey();
}

function readStorage(): LoadResult {
  try {
    return loadSchedules(window.localStorage);
  } catch {
    return { ok: false, message: "Bộ nhớ trình duyệt hiện không khả dụng.", raw: null };
  }
}

function readLocalTombstones(key: string) {
  try {
    return loadTombstones(window.localStorage, key);
  } catch {
    return { ok: false as const, message: "Bộ nhớ trình duyệt hiện không khả dụng." };
  }
}

function writeLocalTombstones(key: string, value: Record<string, number>): string | null {
  try {
    return saveTombstones(window.localStorage, key, value);
  } catch {
    return "Bộ nhớ trình duyệt hiện không khả dụng; không thể lưu trạng thái xóa.";
  }
}

function readLocalSyncChoice(uid: string) {
  try {
    return readCloudSyncEnabled(window.localStorage, uid);
  } catch {
    return { ok: false as const, message: "Bộ nhớ trình duyệt hiện không khả dụng." };
  }
}

function enableLocalSync(uid: string): string | null {
  try {
    return enableCloudSync(window.localStorage, uid);
  } catch {
    return "Bộ nhớ trình duyệt hiện không khả dụng; không thể lưu lựa chọn đồng bộ.";
  }
}

async function getAuthErrorMessage(error: unknown): Promise<string> {
  try {
    const { describeAuthError } = await import("./firebase/auth");
    return describeAuthError(error);
  } catch (loadError) {
    const details = loadError instanceof Error ? ` (${loadError.message})` : "";
    return `Không thể tải mô-đun Firebase Auth${details}.`;
  }
}

export default function App() {
  const [initialLoad] = useState<LoadResult>(() => readStorage());
  const [schedules, setSchedules] = useState<Schedule[]>(initialLoad.ok ? initialLoad.schedules : []);
  const [storageError, setStorageError] = useState(initialLoad.ok ? "" : initialLoad.message);
  const [rawRecovery, setRawRecovery] = useState(initialLoad.ok ? null : initialLoad.raw);
  const [financeInitialLoad] = useState(() => {
    try {
      return loadFinance(window.localStorage);
    } catch {
      return { ok: false as const, message: "Bộ nhớ trình duyệt hiện không khả dụng.", raw: null };
    }
  });
  const [financeEntries, setFinanceEntries] = useState<FinanceEntry[]>(financeInitialLoad.ok ? financeInitialLoad.entries : []);
  const [financeStorageError, setFinanceStorageError] = useState(financeInitialLoad.ok ? "" : financeInitialLoad.message);
  const [scheduleTombstonesInitial] = useState(() => readLocalTombstones(SCHEDULE_TOMBSTONES_KEY));
  const [financeTombstonesInitial] = useState(() => readLocalTombstones(FINANCE_TOMBSTONES_KEY));
  const [scheduleTombstones, setScheduleTombstones] = useState(scheduleTombstonesInitial.ok ? scheduleTombstonesInitial.value : {});
  const [financeTombstones, setFinanceTombstones] = useState(financeTombstonesInitial.ok ? financeTombstonesInitial.value : {});
  const [syncStorageError, setSyncStorageError] = useState(
    scheduleTombstonesInitial.ok ? (financeTombstonesInitial.ok ? "" : financeTombstonesInitial.message) : scheduleTombstonesInitial.message,
  );
  const [selectedDate, setSelectedDate] = useState(todayDate);
  const [view, setView] = useState<CalendarView>("month");
  const [activeSection, setActiveSection] = useState<AppSection>("overview");
  const [dialogSchedule, setDialogSchedule] = useState<Schedule | null | undefined>(undefined);
  const [toast, setToast] = useState("");
  const [reminders, setReminders] = useState<Toast[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [accountPanelOpen, setAccountPanelOpen] = useState(false);
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const firedReminders = useRef(new Set<string>());
  const syncQueue = useRef<Promise<void>>(Promise.resolve());
  const [, refreshClock] = useState(0);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "giờ địa phương", []);

  useEffect(() => {
    const timer = window.setInterval(() => refreshClock((value) => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) {
      setAuthReady(true);
      return;
    }
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import("./firebase/auth")
      .then(({ subscribeToAuth }) => {
        if (!active) return;
        unsubscribe = subscribeToAuth((nextUser) => {
          setUser(nextUser);
          setAuthReady(true);
          setAuthError("");
        }, (message) => {
          setAuthReady(true);
          setAuthError(message);
        });
      })
      .catch(() => {
        if (active) {
          setAuthReady(true);
          setAuthError("Không thể tải mô-đun Firebase Auth.");
        }
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setCloudSyncEnabled(false);
      return;
    }
    const stored = readLocalSyncChoice(user.uid);
    if (!stored.ok) {
      setSyncStorageError(stored.message);
      return;
    }
    setCloudSyncEnabled(stored.enabled);
    if (stored.enabled) void synchronizeWorkspace(user.uid, false);
  }, [user?.uid]);

  useEffect(() => {
    if (typeof Notification !== "undefined") setNotificationPermission(Notification.permission);
  }, []);

  useEffect(() => {
    const checkReminders = () => {
      const now = new Date();
      for (const { schedule, occurrenceDate } of findDueReminders(schedules, now)) {
        const key = `${schedule.id}:${occurrenceDate}`;
        if (firedReminders.current.has(key)) continue;
        firedReminders.current.add(key);
        setReminders((current) => [...current, { id: key, title: schedule.title, date: occurrenceDate }]);

        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification("MSystem · Đến giờ rồi", { body: schedule.title, tag: key });
          } catch {
            setReminders((current) => current.map((item) => item.id === key
              ? { ...item, message: "Thông báo thiết bị không gửi được; lời nhắc trong ứng dụng vẫn còn." }
              : item));
          }
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [schedules]);

  const selectedParts = parseDateKey(selectedDate)!;
  const today = todayDate();
  const daySchedules = useMemo(
    () => schedules
      .filter((schedule) => occursOnDate(schedule, selectedDate))
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedules, selectedDate],
  );

  const currentMonth = today.slice(0, 7);
  const financeSummary = useMemo(() => summarizeFinance(financeEntries, currentMonth), [financeEntries, currentMonth]);

  async function synchronizeWorkspace(uid: string, activate: boolean) {
    if (syncBusy) return;
    if (!initialLoad.ok || !financeInitialLoad.ok || syncStorageError) {
      setToast("Hãy khôi phục dữ liệu cục bộ trước khi bật đồng bộ.");
      return;
    }

    setSyncBusy(true);
    try {
      const { syncFinance, syncSchedules } = await import("./firebase/cloudData");
      const [scheduleResult, financeResult] = await Promise.all([
        syncSchedules(uid, schedules, scheduleTombstones),
        syncFinance(uid, financeEntries, financeTombstones),
      ]);
      const scheduleError = saveSchedules(window.localStorage, scheduleResult.items);
      const financeError = saveFinance(window.localStorage, financeResult.items);
      const scheduleTombstoneError = saveTombstones(window.localStorage, SCHEDULE_TOMBSTONES_KEY, scheduleResult.tombstones);
      const financeTombstoneError = saveTombstones(window.localStorage, FINANCE_TOMBSTONES_KEY, financeResult.tombstones);
      const localError = scheduleError || financeError || scheduleTombstoneError || financeTombstoneError;
      if (localError) {
        setToast(`Firestore đã nhận dữ liệu nhưng không thể cập nhật bản trên thiết bị: ${localError}`);
        return;
      }

      if (activate) {
        const markerError = enableLocalSync(uid);
        if (markerError) {
          setToast(markerError);
          return;
        }
        setCloudSyncEnabled(true);
      }
      setSchedules(scheduleResult.items);
      setFinanceEntries(financeResult.items);
      setScheduleTombstones(scheduleResult.tombstones);
      setFinanceTombstones(financeResult.tombstones);
      setToast("Đã gộp dữ liệu cục bộ và Firestore. Các thay đổi mới sẽ được đồng bộ khi bạn đăng nhập.");
    } catch (error) {
      setToast(error instanceof Error ? `Chưa thể đồng bộ: ${error.message}` : "Chưa thể đồng bộ dữ liệu lên Firebase.");
    } finally {
      setSyncBusy(false);
    }
  }

  function queueScheduleSync(next: Schedule[], tombstones: Record<string, number>) {
    if (!user || !cloudSyncEnabled) return;
    syncQueue.current = syncQueue.current
      .then(async () => {
        const { syncSchedules } = await import("./firebase/cloudData");
        const result = await syncSchedules(user.uid, next, tombstones);
        const scheduleError = saveSchedules(window.localStorage, result.items);
        const tombstoneError = saveTombstones(window.localStorage, SCHEDULE_TOMBSTONES_KEY, result.tombstones);
        if (scheduleError || tombstoneError) throw new Error(scheduleError || tombstoneError || "Không lưu được dữ liệu sau đồng bộ.");
        setSchedules(result.items);
        setScheduleTombstones(result.tombstones);
      })
      .catch((error: unknown) => {
        setToast(error instanceof Error ? `Đã lưu trên thiết bị; đồng bộ lịch thất bại: ${error.message}` : "Đã lưu trên thiết bị; đồng bộ lịch thất bại.");
      });
  }

  function queueFinanceSync(next: FinanceEntry[], tombstones: Record<string, number>) {
    if (!user || !cloudSyncEnabled) return;
    syncQueue.current = syncQueue.current
      .then(async () => {
        const { syncFinance } = await import("./firebase/cloudData");
        const result = await syncFinance(user.uid, next, tombstones);
        const financeError = saveFinance(window.localStorage, result.items);
        const tombstoneError = saveTombstones(window.localStorage, FINANCE_TOMBSTONES_KEY, result.tombstones);
        if (financeError || tombstoneError) throw new Error(financeError || tombstoneError || "Không lưu được dữ liệu sau đồng bộ.");
        setFinanceEntries(result.items);
        setFinanceTombstones(result.tombstones);
      })
      .catch((error: unknown) => {
        setToast(error instanceof Error ? `Đã lưu trên thiết bị; đồng bộ tài chính thất bại: ${error.message}` : "Đã lưu trên thiết bị; đồng bộ tài chính thất bại.");
      });
  }

  function persist(next: Schedule[], successMessage: string, nextTombstones = scheduleTombstones): boolean {
    if (syncBusy) {
      setToast("Đợi đồng bộ xong trước khi thay đổi lịch.");
      return false;
    }
    if (!initialLoad.ok && storageError === initialLoad.message) {
      setToast("Dữ liệu hiện tại chưa được khôi phục. Hãy tải bản sao hoặc xác nhận xóa dữ liệu lỗi trước.");
      return false;
    }
    let error = "";
    try {
      error = saveSchedules(window.localStorage, next) ?? "";
    } catch {
      error = "Không thể truy cập bộ nhớ trình duyệt để lưu lịch.";
    }
    setStorageError(error);
    if (error) {
      setToast(error);
      return false;
    }
    setSchedules(next);
    setScheduleTombstones(nextTombstones);
    setToast(successMessage);
    queueScheduleSync(next, nextTombstones);
    return true;
  }

  function persistFinance(next: FinanceEntry[], successMessage: string, nextTombstones = financeTombstones): boolean {
    if (syncBusy) {
      setToast("Đợi đồng bộ xong trước khi thay đổi giao dịch.");
      return false;
    }
    if (!financeInitialLoad.ok && financeStorageError === financeInitialLoad.message) {
      setToast("Dữ liệu tài chính chưa được khôi phục. Bản gốc vẫn được giữ nguyên.");
      return false;
    }
    let error = "";
    try {
      error = saveFinance(window.localStorage, next) ?? "";
    } catch {
      error = "Không thể truy cập bộ nhớ trình duyệt để lưu giao dịch.";
    }
    if (error) {
      setFinanceStorageError(error);
      setToast(error);
      return false;
    }
    setFinanceEntries(next);
    setFinanceTombstones(nextTombstones);
    setToast(successMessage);
    queueFinanceSync(next, nextTombstones);
    return true;
  }

  function saveDraft(draft: ScheduleDraft) {
    const saved: Schedule = dialogSchedule
      ? { ...dialogSchedule, ...draft, updatedAt: Date.now() }
      : { ...draft, id: createId(), updatedAt: Date.now(), completedDates: [] };
    const next = dialogSchedule
      ? schedules.map((item) => item.id === saved.id ? saved : item)
      : [...schedules, saved];
    if (persist(next, dialogSchedule ? "Đã lưu thay đổi." : "Đã thêm lịch mới.")) {
      setDialogSchedule(undefined);
    }
  }

  function toggleCompletion(schedule: Schedule, occurrenceDate: string) {
    const completedDates = schedule.completedDates.includes(occurrenceDate)
      ? schedule.completedDates.filter((date) => date !== occurrenceDate)
      : [...schedule.completedDates, occurrenceDate];
    persist(
      schedules.map((item) => item.id === schedule.id ? { ...item, completedDates, updatedAt: Date.now() } : item),
      completedDates.includes(occurrenceDate) ? "Đã đánh dấu hoàn thành." : "Đã khôi phục lịch.",
    );
  }

  function deleteSchedule(schedule: Schedule) {
    if (syncBusy) {
      setToast("Đợi đồng bộ xong trước khi xóa lịch.");
      return;
    }
    if (!window.confirm(`Xóa “${schedule.title}” và các lần lặp của lịch này?`)) return;
    const nextTombstones = { ...scheduleTombstones, [schedule.id]: Date.now() };
    const tombstoneError = writeLocalTombstones(SCHEDULE_TOMBSTONES_KEY, nextTombstones);
    if (tombstoneError) {
      setToast(tombstoneError);
      return;
    }
    if (!persist(schedules.filter((item) => item.id !== schedule.id), "Đã xóa lịch.", nextTombstones)) {
      const rollbackError = writeLocalTombstones(SCHEDULE_TOMBSTONES_KEY, scheduleTombstones);
      if (rollbackError) setToast(`${storageError} ${rollbackError}`);
    }
  }

  function createFinanceEntry(entry: Omit<FinanceEntry, "id" | "updatedAt">) {
    const next = [{ ...entry, id: createId(), updatedAt: Date.now() }, ...financeEntries];
    persistFinance(next, "Đã lưu giao dịch.");
  }

  function deleteFinanceEntry(entry: FinanceEntry) {
    if (syncBusy) {
      setToast("Đợi đồng bộ xong trước khi xóa giao dịch.");
      return;
    }
    if (!window.confirm(`Xóa giao dịch “${entry.title}”?`)) return;
    const nextTombstones = { ...financeTombstones, [entry.id]: Date.now() };
    const tombstoneError = writeLocalTombstones(FINANCE_TOMBSTONES_KEY, nextTombstones);
    if (tombstoneError) {
      setToast(tombstoneError);
      return;
    }
    if (!persistFinance(financeEntries.filter((item) => item.id !== entry.id), "Đã xóa giao dịch.", nextTombstones)) {
      const rollbackError = writeLocalTombstones(FINANCE_TOMBSTONES_KEY, financeTombstones);
      if (rollbackError) setToast(`${financeStorageError} ${rollbackError}`);
    }
  }

  async function handleSignIn(provider: AuthProviderName) {
    setAuthBusy(true);
    setAuthError("");
    try {
      const { signIn: signInWithProvider } = await import("./firebase/auth");
      await signInWithProvider(provider);
    } catch (error) {
      setAuthError(await getAuthErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    setAuthBusy(true);
    try {
      const { logOut } = await import("./firebase/auth");
      await logOut();
      setToast("Đã đăng xuất. Dữ liệu cục bộ vẫn còn trên thiết bị.");
    } catch (error) {
      setAuthError(await getAuthErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  }

  function activateCloudSync() {
    if (!user) return;
    const approved = window.confirm(
      "Gộp lịch và giao dịch đang lưu trên thiết bị với dữ liệu trong Firestore? Mục trùng ID sẽ dùng bản cập nhật mới hơn; không xóa dữ liệu cục bộ.",
    );
    if (approved) void synchronizeWorkspace(user.uid, true);
  }

  function shiftDate(direction: number) {
    if (view === "day") setSelectedDate((current) => addDays(current, direction));
    else if (view === "month") setSelectedDate((current) => addMonths(current, direction));
    else setSelectedDate((current) => addYears(current, direction));
  }

  function changeView(nextView: CalendarView) {
    setView(nextView);
  }

  function enableNotifications() {
    if (typeof Notification === "undefined") {
      setNotificationPermission("unsupported");
      setToast("Trình duyệt này chưa hỗ trợ thông báo hệ thống. Nhắc trong ứng dụng vẫn hoạt động.");
      return;
    }
    if (!window.isSecureContext && window.location.hostname !== "localhost") {
      setToast("Thông báo hệ thống cần một kết nối an toàn (HTTPS hoặc localhost).");
      return;
    }
    void Notification.requestPermission()
      .then((permission) => {
        setNotificationPermission(permission);
        setToast(permission === "granted"
          ? "Đã bật thông báo thiết bị. Nhắc chỉ được thử khi ứng dụng đang chạy."
          : "Quyền thông báo chưa được cấp. Nhắc trong ứng dụng vẫn hoạt động.");
      })
      .catch(() => {
        setNotificationPermission("denied");
        setToast("Không thể yêu cầu quyền thông báo. Bạn vẫn có thể dùng nhắc trong ứng dụng.");
      });
  }

  function recoverRawData() {
    if (rawRecovery === null) return;
    const blob = new Blob([rawRecovery], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "msystem-du-lieu-lich-can-khoi-phuc.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function resetDamagedData() {
    if (!window.confirm("Xóa dữ liệu lịch bị lỗi khỏi trình duyệt? Hãy tải bản sao trước nếu cần giữ lại.")) return;
    const error = clearSchedules(window.localStorage);
    if (error) {
      setStorageError(error);
      return;
    }
    setSchedules([]);
    setStorageError("");
    setRawRecovery(null);
    setToast("Đã xóa dữ liệu lỗi. Bạn có thể bắt đầu tạo lịch mới.");
  }

  const headerTitle = view === "day"
    ? formatDate(selectedDate)
    : view === "month"
      ? new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" }).format(new Date(selectedParts.year, selectedParts.month - 1, 1))
      : String(selectedParts.year);
  const dayCountLabel = (count: number) => count === 1 ? "1 lịch" : `${count} lịch`;
  const sectionLabel: Record<AppSection, string> = {
    overview: "Tổng quan",
    news: "Tin tức",
    schedule: "Lịch trình",
    finance: "Tài chính",
  };

  return (
    <div className="app-shell" data-section={activeSection}>
      <AmbientBackground section={activeSection} />
      <a className="skip-link" href="#main-content">Bỏ qua điều hướng</a>
      <aside className="sidebar" aria-label="Điều hướng ứng dụng">
        <a className="brand" href="#main-content" aria-label="MSystem, về tổng quan" onClick={() => setActiveSection("overview")}>
          <span className="brand-mark" aria-hidden="true"><span className="brand-mark-glyph">M</span></span>
          <span className="brand-word">MSystem</span>
        </a>
        <div className="sidebar-caption">KHÔNG GIAN CỦA BẠN</div>
        <nav className="primary-nav" aria-label="Chính">
          {([
            { id: "overview", label: "Tổng quan", icon: "⌂" },
            { id: "news", label: "Tin tức", icon: "✦" },
            { id: "schedule", label: "Lịch trình", icon: "◷" },
            { id: "finance", label: "Tài chính", icon: "₫" },
          ] as const).map((item) => (
            <button
              className={`nav-item${activeSection === item.id ? " is-current" : ""}`}
              type="button"
              key={item.id}
              aria-current={activeSection === item.id ? "page" : undefined}
              onClick={() => setActiveSection(item.id)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
              {item.id === "schedule" && <span className="nav-count">{schedules.filter((entry) => occursOnDate(entry, today)).length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-rule" />
        <div className="sidebar-caption">NHẮC NHỞ</div>
        <div className="sidebar-reminder-copy">
          <span className="reminder-mini-icon" aria-hidden="true">✦</span>
          <p>Giữ những điều quan trọng ở gần bạn.</p>
          <button type="button" onClick={enableNotifications}>Thiết lập thông báo <span aria-hidden="true">↗</span></button>
        </div>

        <div className="sidebar-bottom">
          <span className={`local-dot${cloudSyncEnabled ? " cloud-dot" : ""}`} aria-hidden="true" />
          <span>{cloudSyncEnabled ? "Đồng bộ Firebase đang bật" : "Dữ liệu đang lưu trên thiết bị"}</span>
        </div>
      </aside>

      <main className="main-area" id="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>MSystem</span><span className="breadcrumb-separator">/</span><strong>{sectionLabel[activeSection]}</strong></div>
          <div className="topbar-actions">
            <span className="privacy-chip"><span aria-hidden="true">{cloudSyncEnabled ? "↻" : "⌂"}</span> {cloudSyncEnabled ? "Đồng bộ Firebase" : "Lưu trên thiết bị"}</span>
            <button
              className="account-toggle"
              type="button"
              aria-expanded={accountPanelOpen}
              aria-controls={accountPanelOpen ? "account-panel" : undefined}
              onClick={() => setAccountPanelOpen((open) => !open)}
            >
              <span aria-hidden="true">{user ? (user.displayName?.slice(0, 1) || "●") : "◎"}</span>
              <span className="account-toggle-label">{user ? "Tài khoản" : "Đăng nhập"}</span>
            </button>
            {activeSection === "schedule" && (
              <button className="button button-primary top-add-button" type="button" disabled={syncBusy} onClick={() => setDialogSchedule(null)}>
                <span aria-hidden="true">＋</span> Thêm lịch
              </button>
            )}
          </div>
        </header>

        <div className="page-content">
          {accountPanelOpen && (
            <section className="account-panel" id="account-panel" aria-labelledby="account-heading">
              <div className="account-panel-heading">
                <div>
                  <p className="eyebrow">TÀI KHOẢN & ĐỒNG BỘ</p>
                  <h2 id="account-heading">{user ? (user.displayName?.trim() || user.email || "Tài khoản MSystem") : "Kết nối tài khoản MSystem"}</h2>
                </div>
                <button className="text-button" type="button" onClick={() => setAccountPanelOpen(false)} aria-label="Đóng phần tài khoản">Đóng</button>
              </div>
              {!firebaseConfigured ? (
                <div className="account-config-notice">
                  <strong>Firebase chưa được cấu hình.</strong>
                  <p>Sao chép <code>.env.example</code> thành <code>.env.local</code>, điền cấu hình Firebase Web App rồi khởi động lại ứng dụng.</p>
                  <p>Đăng nhập Google, Apple và Microsoft chỉ hoạt động sau khi bật từng nhà cung cấp trong Firebase Console.</p>
                </div>
              ) : user ? (
                <div className="account-panel-body">
                  <p className="account-email">{user.email || "Tài khoản đã đăng nhập"}</p>
                  {cloudSyncEnabled ? (
                    <p className="sync-state"><span className="local-dot cloud-dot" aria-hidden="true" /> Đồng bộ dữ liệu đã được bật cho tài khoản này.</p>
                  ) : (
                    <div className="sync-opt-in">
                      <p>Dữ liệu vẫn chỉ nằm trên thiết bị cho đến khi bạn chủ động gộp lịch và giao dịch với Firestore.</p>
                      {(syncStorageError || storageError || financeStorageError) && <p className="form-error" role="alert">{syncStorageError || storageError || financeStorageError}</p>}
                      <button className="button button-primary" type="button" disabled={syncBusy || Boolean(syncStorageError || storageError || financeStorageError)} onClick={activateCloudSync}>
                        {syncBusy ? "Đang gộp dữ liệu…" : "Xác nhận gộp và bật đồng bộ"}
                      </button>
                    </div>
                  )}
                  <button className="button button-secondary" type="button" disabled={authBusy || syncBusy} onClick={() => void handleSignOut()}>Đăng xuất</button>
                </div>
              ) : (
                <div className="account-panel-body">
                  <p>Đăng nhập là tùy chọn. Lịch và sổ thu chi hiện vẫn dùng được trên thiết bị này.</p>
                  {!authReady && <p role="status">Đang kiểm tra trạng thái tài khoản…</p>}
                  <div className="provider-buttons">
                    <button className="provider-button" type="button" disabled={authBusy || !authReady} onClick={() => void handleSignIn("google")}>Google</button>
                    <button className="provider-button" type="button" disabled={authBusy || !authReady} onClick={() => void handleSignIn("apple")}>Apple</button>
                    <button className="provider-button" type="button" disabled={authBusy || !authReady} onClick={() => void handleSignIn("microsoft")}>Microsoft</button>
                  </div>
                  <p className="account-hint">Sau lần gộp đầu tiên, các mục mới và thao tác xóa sẽ đồng bộ khi bạn đang đăng nhập.</p>
                </div>
              )}
              {authError && <p className="account-error" role="alert">{authError}</p>}
            </section>
          )}

          {activeSection === "overview" && (
            <OverviewPage schedules={schedules} financeSummary={financeSummary} onNavigate={setActiveSection} />
          )}
          {activeSection === "news" && <NewsPage />}
          {activeSection === "finance" && (
            <FinancePage entries={financeEntries} storageError={financeStorageError} disabled={syncBusy} onCreate={createFinanceEntry} onDelete={deleteFinanceEntry} />
          )}

          {activeSection === "schedule" && (
            <>
          <section className="welcome-row">
            <div>
              <p className="eyebrow">{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
              <h1>Mọi việc đúng nhịp,<br className="mobile-break" /> rõ cả ngày.</h1>
              <p className="welcome-subtitle">Sắp xếp những điều quan trọng, theo cách của bạn.</p>
            </div>
            <div className="orbit-card" aria-hidden="true">
              <span className="orbit-caption">mỗi việc, đúng nhịp</span>
            </div>
          </section>

          {(storageError || (!initialLoad.ok && rawRecovery)) && (
            <section className="storage-warning" role="alert">
              <span className="warning-icon" aria-hidden="true">!</span>
              <div className="warning-copy">
                <strong>Dữ liệu lịch cần được kiểm tra</strong>
                <p>{storageError || "Một số dữ liệu chưa thể lưu."} Lịch cũ chưa bị ghi đè.</p>
              </div>
              {rawRecovery !== null && <button className="button button-secondary" type="button" onClick={recoverRawData}>Tải bản sao</button>}
              {!initialLoad.ok && <button className="text-button danger-text" type="button" onClick={resetDamagedData}>Xóa dữ liệu lỗi</button>}
            </section>
          )}

          <section className="calendar-panel" aria-labelledby="calendar-heading">
            <div className="calendar-topline">
              <div className="calendar-title-wrap">
                <span className="section-mark" aria-hidden="true" />
                <div>
                  <p className="eyebrow">KẾ HOẠCH CỦA BẠN</p>
                  <h2 id="calendar-heading">{headerTitle}</h2>
                </div>
              </div>
              <div className="view-switch" role="group" aria-label="Chế độ xem lịch">
                {(["day", "month", "year"] as CalendarView[]).map((item) => (
                  <button type="button" key={item} aria-pressed={view === item} className={view === item ? "view-button is-selected" : "view-button"} onClick={() => changeView(item)}>
                    {item === "day" ? "Ngày" : item === "month" ? "Tháng" : "Năm"}
                  </button>
                ))}
              </div>
            </div>

            <div className="calendar-toolbar">
              <div className="date-nav">
                <button className="icon-button" type="button" aria-label="Lùi một bước" onClick={() => shiftDate(-1)}>‹</button>
                <button className="icon-button" type="button" aria-label="Tiến một bước" onClick={() => shiftDate(1)}>›</button>
                <button className="button button-secondary today-button" type="button" onClick={() => setSelectedDate(today)}>Hôm nay</button>
                <label className="date-input-wrap">
                  <span className="visually-hidden">Chọn ngày</span>
                  <input aria-label="Chọn ngày" type="date" value={selectedDate} onChange={(event) => {
                    if (parseDateKey(event.target.value)) setSelectedDate(event.target.value);
                  }} />
                </label>
              </div>
              <p className="timezone-note"><span aria-hidden="true">◷</span> Giờ địa phương · {timezone}</p>
            </div>

            {view === "month" && (
              <div className="month-calendar" role="group" aria-label="Lịch tháng">
                <div className="weekday-row" aria-hidden="true">
                  {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => <span key={day}>{day}</span>)}
                </div>
                <div className="month-grid">
                  {monthGrid(selectedDate).map((day) => {
                    const parts = parseDateKey(day)!;
                    const dayItems = schedules.filter((item) => occursOnDate(item, day));
                    const isSelected = day === selectedDate;
                    const isToday = day === today;
                    const inMonth = parts.month === selectedParts.month;
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`calendar-day${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}${inMonth ? "" : " is-outside"}`}
                        aria-label={`${formatDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${dayCountLabel(dayItems.length)}${isToday ? ", hôm nay" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedDate(day)}
                      >
                        <span className="day-number">{parts.day}</span>
                        {isToday && <span className="today-label">Hôm nay</span>}
                        {dayItems.length > 0 && (
                          <span className="day-indicators" aria-hidden="true">
                            {dayItems.slice(0, 3).map((item) => <i className={`event-dot ${item.kind}`} key={item.id} />)}
                            {dayItems.length > 3 && <small>+{dayItems.length - 3}</small>}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="calendar-legend">
                  <span><i className="event-dot task" aria-hidden="true" /> Việc cần làm</span>
                  <span><i className="event-dot event" aria-hidden="true" /> Sự kiện</span>
                </div>
              </div>
            )}

            {view === "day" && (
              <div className="day-view">
                <div className="day-view-date">
                  <span className="day-view-number">{selectedParts.day}</span>
                  <div><strong>{new Intl.DateTimeFormat("vi-VN", { weekday: "long" }).format(new Date(selectedParts.year, selectedParts.month - 1, selectedParts.day))}</strong><span>{new Intl.DateTimeFormat("vi-VN", { month: "long", year: "numeric" }).format(new Date(selectedParts.year, selectedParts.month - 1, 1))}</span></div>
                </div>
                <div className="day-view-divider" />
                <p className="day-view-caption">{dayCountLabel(daySchedules.length)} trong ngày</p>
              </div>
            )}

            {view === "year" && (
              <div className="year-grid" aria-label={`Các tháng trong năm ${selectedParts.year}`}>
                {Array.from({ length: 12 }, (_, index) => {
                  const month = index + 1;
                  const count = schedules.filter((item) => {
                    if (item.repeat === "none") {
                      const parts = parseDateKey(item.startDate)!;
                      return parts.year === selectedParts.year && parts.month === month;
                    }
                    return Array.from({ length: daysInMonth(selectedParts.year, month) }, (_, day) =>
                      occursOnDate(item, dateKey(selectedParts.year, month, day + 1))).some(Boolean);
                  }).length;
                  const selected = month === selectedParts.month;
                  return (
                    <button className={`year-month-card${selected ? " is-selected" : ""}`} type="button" key={month} onClick={() => {
                      setSelectedDate(dateKey(selectedParts.year, month, Math.min(selectedParts.day, daysInMonth(selectedParts.year, month))));
                      setView("month");
                    }}>
                      <span className="year-month-name">{new Intl.DateTimeFormat("vi-VN", { month: "long" }).format(new Date(selectedParts.year, month - 1, 1))}</span>
                      <span className="year-month-count">{dayCountLabel(count)}</span>
                      <span className="year-mini-markers" aria-hidden="true">{Array.from({ length: Math.min(count, 5) }, (_, i) => <i key={i} />)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <div className="lower-grid">
            <section className="agenda-panel" aria-labelledby="agenda-heading">
              <div className="agenda-heading-row">
                <div>
                  <p className="eyebrow">{formatDate(selectedDate, { weekday: "long" }).toLocaleUpperCase("vi-VN")}</p>
                  <h2 id="agenda-heading">Nhịp trong ngày</h2>
                </div>
                <span className="agenda-count">{daySchedules.length.toString().padStart(2, "0")} <span>lịch</span></span>
              </div>
              {daySchedules.length === 0 ? (
                <div className="empty-agenda">
                  <span className="empty-icon" aria-hidden="true">✳</span>
                  <div><strong>Khoảng trống cũng có giá trị.</strong><p>Chưa có lịch nào cho ngày này.</p></div>
                  <button className="button button-secondary" type="button" disabled={syncBusy} onClick={() => setDialogSchedule(null)}>Thêm lịch</button>
                </div>
              ) : (
                <ul className="agenda-list">
                  {daySchedules.map((schedule) => {
                    const completed = schedule.completedDates.includes(selectedDate);
                    return (
                      <li className={`agenda-item${completed ? " is-complete" : ""}`} key={schedule.id}>
                        <button
                          className={`completion-button${completed ? " is-checked" : ""}`}
                          type="button"
                          disabled={syncBusy}
                          aria-label={`${completed ? "Bỏ hoàn thành" : "Đánh dấu hoàn thành"}: ${schedule.title}`}
                          aria-pressed={completed}
                          onClick={() => toggleCompletion(schedule, selectedDate)}
                        >
                          {completed && <span aria-hidden="true">✓</span>}
                        </button>
                        <div className="agenda-time">{formatTime(schedule.startTime)}<span>{formatTime(schedule.endTime)}</span></div>
                        <div className={`agenda-card ${schedule.kind}`}>
                          <div className="agenda-card-top">
                            <span className={`type-label ${schedule.kind}`}>{schedule.kind === "task" ? "VIỆC CẦN LÀM" : "SỰ KIỆN"}</span>
                            <div className="card-actions">
                              <button type="button" className="card-action" disabled={syncBusy} aria-label={`Sửa ${schedule.title}`} onClick={() => setDialogSchedule(schedule)}>Sửa</button>
                              <button type="button" className="card-action delete-action" disabled={syncBusy} aria-label={`Xóa ${schedule.title}`} onClick={() => deleteSchedule(schedule)}>Xóa</button>
                            </div>
                          </div>
                          <h3>{schedule.title}</h3>
                          {schedule.notes && <p className="agenda-notes">{schedule.notes}</p>}
                          <div className="agenda-card-footer">
                            {schedule.repeat !== "none" && <span className="repeat-label"><span aria-hidden="true">↻</span> {recurrenceLabel(schedule.repeat)}</span>}
                            {schedule.reminderMinutes !== null && <span className="reminder-label"><span aria-hidden="true">◷</span> Nhắc {schedule.reminderMinutes === 0 ? "đúng giờ" : `${schedule.reminderMinutes} phút trước`}</span>}
                            {completed && <span className="completed-label">Đã hoàn thành</span>}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <aside className="day-aside" aria-label="Thông tin lịch">
              <section className="focus-card">
                <div className="focus-card-top"><span className="focus-spark" aria-hidden="true">✦</span><span>NHỊP CỦA NGÀY</span></div>
                <p className="focus-quote">“Không cần làm tất cả. Chỉ cần bắt đầu từ điều quan trọng.”</p>
                <div className="focus-divider" />
                <div className="focus-date-line"><span className="focus-date-number">{parseDateKey(selectedDate)!.day}</span><div><strong>{new Intl.DateTimeFormat("vi-VN", { month: "long" }).format(new Date(selectedParts.year, selectedParts.month - 1, 1))}</strong><span>{selectedParts.year}</span></div></div>
                <p className="focus-smallprint">Một ngày vừa đủ bắt đầu từ một việc nhỏ.</p>
              </section>
              <section className="local-info-card">
                <div className="local-info-icon" aria-hidden="true">⌂</div>
                <div><strong>Riêng tư theo mặc định</strong><p>{cloudSyncEnabled ? "Lịch được gắn với tài khoản riêng của bạn trong Firestore." : "Lịch luôn được lưu cục bộ cho đến khi bạn chủ động bật đồng bộ."}</p></div>
                <span className="local-status">{cloudSyncEnabled ? "ĐỒNG BỘ" : "CỤC BỘ"}</span>
              </section>
              {notificationPermission !== "granted" && (
                <button className="notification-setup" type="button" onClick={enableNotifications}>
                  <span className="notification-setup-icon" aria-hidden="true">♧</span>
                  <span><strong>{notificationPermission === "denied" ? "Quyền thông báo đang tắt" : "Bật thông báo trên thiết bị"}</strong><small>{notificationPermission === "denied" ? "Thay đổi quyền trong cài đặt trình duyệt" : "Chỉ yêu cầu quyền khi bạn chọn"}</small></span>
                  <span className="notification-arrow" aria-hidden="true">›</span>
                </button>
              )}
            </aside>
          </div>
          <footer className="page-footer"><span>MSystem · Một việc một lúc.</span><span>Thời gian hiển thị theo {timezone}.</span></footer>
            </>
          )}
        </div>
      </main>

      <div className="status-toast" role="status" aria-live="polite" aria-atomic="true">
        {toast && <><span>{toast}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setToast("")}>×</button></>}
      </div>
      <section className="reminder-region" role="region" aria-label="Lời nhắc trong ứng dụng" aria-live="polite">
        {reminders.map((reminder) => (
          <div className="reminder-toast" key={reminder.id}>
            <span className="reminder-toast-icon" aria-hidden="true">◷</span>
            <div><strong>Đến giờ rồi</strong><p>{reminder.title}</p>{reminder.message && <small>{reminder.message}</small>}</div>
            <button type="button" aria-label={`Đóng lời nhắc ${reminder.title}`} onClick={() => setReminders((current) => current.filter((item) => item.id !== reminder.id))}>×</button>
          </div>
        ))}
      </section>
      {dialogSchedule !== undefined && (
        <ScheduleDialog
          key={dialogSchedule?.id ?? "new"}
          initialDate={selectedDate}
          schedule={dialogSchedule ?? undefined}
          onClose={() => setDialogSchedule(undefined)}
          onSave={saveDraft}
        />
      )}
    </div>
  );
}

function daysInMonth(year: number, month: number): number {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, 0);
  return date.getUTCDate();
}
