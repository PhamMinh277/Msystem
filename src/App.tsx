import { useEffect, useMemo, useRef, useState } from "react";
import AmbientBackground from "./components/AmbientBackground";
import FinancePage from "./components/FinancePage";
import NewsPage from "./components/NewsPage";
import OverviewPage from "./components/OverviewPage";
import FileConverterPage from "./components/FileConverterPage";
import VirusScannerPage from "./components/VirusScannerPage";
import AccountPanel from "./components/AccountPanel";
import PolicyDialog from "./components/PolicyDialog";
import {
  subscribeToAuth,
  getUserLabel,
  type User,
} from "./firebase/auth";
import ScheduleDialog from "./components/ScheduleDialog";
import {
  addDays,
  addMonths,
  addYears,
  dateKey,
  formatDate,
  formatTime,
  localDateKey,
  monthGrid,
  parseDateKey,
} from "./domain/dates";
import { loadFinance, saveFinance, summarizeFinance, type FinanceEntry } from "./domain/finance";
import { occursOnDate } from "./domain/recurrence";
import { clearSchedules, loadSchedules, saveSchedules, type LoadResult } from "./domain/storage";
import { findDueReminders, findUpcomingReminders } from "./domain/reminders";
import type { CalendarView, Schedule, ScheduleDraft } from "./domain/types";
import { useLanguage, type Language } from "./i18n";

type Toast = { id: string; title: string; date: string; message?: string };
type AppSection = "overview" | "news" | "schedule" | "finance" | "converter" | "scanner";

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

const sectionIds: AppSection[] = ["overview", "news", "schedule", "finance", "converter", "scanner"];

export default function App() {
  const { language, setLanguage, t } = useLanguage();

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
  const [selectedDate, setSelectedDate] = useState(todayDate);
  const [view, setView] = useState<CalendarView>("month");
  const [activeSection, setActiveSection] = useState<AppSection>("overview");
  const [sectionKey, setSectionKey] = useState(0);
  const [dialogSchedule, setDialogSchedule] = useState<Schedule | null | undefined>(undefined);
  const [toast, setToast] = useState("");
  const [reminders, setReminders] = useState<Toast[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [accountPanelOpen, setAccountPanelOpen] = useState(false);
  const [policyDialogOpen, setPolicyDialogOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const firedReminders = useRef(new Set<string>());
  const [, refreshClock] = useState(0);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "giờ địa phương", []);
  const upcomingReminders = useMemo(() => findUpcomingReminders(schedules, new Date()), [schedules, refreshClock]);

  useEffect(() => {
    const timer = window.setInterval(() => refreshClock((value) => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof Notification !== "undefined") setNotificationPermission(Notification.permission);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth(
      (u) => {
        setUser(u);
      },
      () => undefined,
    );
    return () => unsubscribe();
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
            new Notification(t("common", "notificationsTitle"), { body: schedule.title, tag: key });
          } catch {
            setReminders((current) => current.map((item) => item.id === key
              ? { ...item, message: t("common", "notificationsBodyDevice") }
              : item));
          }
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [schedules, t]);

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

  function persist(next: Schedule[], successMessage: string): boolean {
    if (!initialLoad.ok && storageError === initialLoad.message) {
      setToast(t("common", "toastRestoreNeeded"));
      return false;
    }
    let error = "";
    try {
      error = saveSchedules(window.localStorage, next) ?? "";
    } catch {
      error = t("common", "toastStorageUnavailable");
    }
    setStorageError(error);
    if (error) {
      setToast(error);
      return false;
    }
    setSchedules(next);
    setToast(successMessage);
    return true;
  }

  function persistFinance(next: FinanceEntry[], successMessage: string): boolean {
    if (!financeInitialLoad.ok && financeStorageError === financeInitialLoad.message) {
      setToast(t("common", "toastFinanceRestoreNeeded"));
      return false;
    }
    let error = "";
    try {
      error = saveFinance(window.localStorage, next) ?? "";
    } catch {
      error = t("common", "toastStorageUnavailableFinance");
    }
    setFinanceStorageError(error);
    if (error) {
      setToast(error);
      return false;
    }
    setFinanceEntries(next);
    setToast(successMessage);
    return true;
  }

  function saveDraft(draft: ScheduleDraft) {
    const saved: Schedule = dialogSchedule
      ? { ...dialogSchedule, ...draft, updatedAt: Date.now() }
      : { ...draft, id: createId(), updatedAt: Date.now(), completedDates: [] };
    const next = dialogSchedule
      ? schedules.map((item) => item.id === saved.id ? saved : item)
      : [...schedules, saved];
    if (persist(next, dialogSchedule ? t("common", "toastUpdated") : t("common", "toastAdded"))) {
      setDialogSchedule(undefined);
    }
  }

  function toggleCompletion(schedule: Schedule, occurrenceDate: string) {
    const completedDates = schedule.completedDates.includes(occurrenceDate)
      ? schedule.completedDates.filter((date) => date !== occurrenceDate)
      : [...schedule.completedDates, occurrenceDate];
    persist(
      schedules.map((item) => item.id === schedule.id ? { ...item, completedDates, updatedAt: Date.now() } : item),
      t("common", "toastSaved"),
    );
  }

  function deleteSchedule(schedule: Schedule) {
    if (!window.confirm(t("common", "toastConfirmDelete", { title: schedule.title }))) return;
    persist(schedules.filter((item) => item.id !== schedule.id), t("common", "toastDeleted"));
  }

  function createFinanceEntry(entry: Omit<FinanceEntry, "id" | "updatedAt">) {
    const next = [{ ...entry, id: createId(), updatedAt: Date.now() }, ...financeEntries];
    persistFinance(next, t("common", "toastSaved"));
  }

  function deleteFinanceEntry(entry: FinanceEntry) {
    if (!window.confirm(t("common", "toastConfirmDeleteFinance", { title: entry.title }))) return;
    persistFinance(financeEntries.filter((item) => item.id !== entry.id), t("common", "toastDeletedFinance"));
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
      setToast(t("common", "notificationsDenied"));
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

  const sectionLabel = (id: AppSection) => {
    if (id === "overview") return t("common", "overview");
    if (id === "news") return t("common", "news");
    if (id === "schedule") return t("common", "schedule");
    if (id === "finance") return t("common", "finance");    if (id === "scanner") return "Quet virus";
    return t("converter", "record");
  };

  const navLabel = (id: AppSection) => {
    if (id === "overview") return t("common", "navOverview");
    if (id === "news") return t("common", "navNews");
    if (id === "schedule") return t("common", "navSchedule");
    if (id === "finance") return t("common", "navFinance");
    if (id === "scanner") return "Quet virus";
    return t("converter", "record");
  };

  const navIcon = (id: AppSection) => {
    if (id === "overview") return "⌂";
    if (id === "news") return "✦";
    if (id === "schedule") return "◷";
    if (id === "finance") return "₫";
    return "↻";
  };

  const repeatLabel = (rule: string) => {
    if (rule === "none") return t("repeat", "none");
    if (rule === "daily") return t("repeat", "daily");
    if (rule === "weekly") return t("repeat", "weekly");
    if (rule === "monthly") return t("repeat", "monthly");
    return t("repeat", "yearly");
  };

  return (
    <div className="app-shell" data-section={activeSection}>
      <AmbientBackground section={activeSection} />
      <a className="skip-link" href="#main-content">{t("common", "skipLink")}</a>
      <aside className="sidebar" aria-label={t("common", "appName")}>
        <a className="brand" href="#main-content" aria-label={`${t("common", "appName")}, về ${t("common", "overview").toLowerCase()}`} onClick={() => { setActiveSection("overview"); setSectionKey((k) => k + 1); }}>
          <span className="brand-mark" aria-hidden="true"><span className="brand-mark-glyph">M</span></span>
          <span className="brand-word">{t("common", "brandWord")}</span>
        </a>
        <div className="sidebar-caption">{t("common", "sidebarCaption")}</div>
        <nav className="primary-nav" aria-label="Chính">
          {sectionIds.map((item) => (
            <button
              className={`nav-item${activeSection === item ? " is-current" : ""}`}
              type="button"
              key={item}
              aria-current={activeSection === item ? "page" : undefined}
              onClick={() => { setActiveSection(item); setSectionKey((k) => k + 1); }}
            >
              <span className="nav-icon" aria-hidden="true">{navIcon(item)}</span>
              <span className="nav-label">{navLabel(item)}</span>
              {item === "schedule" && <span className="nav-count">{schedules.filter((entry) => occursOnDate(entry, today)).length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-rule" />
        <div className="sidebar-caption">NHẮC NHỞ</div>
        {upcomingReminders.length > 0 ? (
          <div className="sidebar-upcoming-reminders">
            {upcomingReminders.map(({ schedule, occurrenceDate, dueAt }) => (
              <div className="sidebar-reminder-item" key={`${schedule.id}:${occurrenceDate}`}>
                <span className="sidebar-reminder-time">{dueAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
                <span className="sidebar-reminder-title">{schedule.title}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="sidebar-reminder-copy">
            <span className="reminder-mini-icon" aria-hidden="true">✦</span>
            <p>{t("common", "reminderCopy")}</p>
          </div>
        )}
        <div className="sidebar-reminder-setup">
          <button type="button" onClick={enableNotifications}>{t("common", "enableNotifications")} <span aria-hidden="true">↗</span></button>
        </div>

        <div className="sidebar-bottom">
          <span className="local-dot" aria-hidden="true" />
          <span>{t("common", "dataLocal")}</span>
        </div>
      </aside>

      <main className="main-area" id="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>{t("common", "appName")}</span><span className="breadcrumb-separator">/</span><strong>{sectionLabel(activeSection)}</strong></div>
          <div className="topbar-actions">
            <span className="privacy-chip"><span aria-hidden="true">⌂</span> {t("common", "dataLocal")}</span>
            <div className="language-picker">
              <label className="language-label" aria-hidden="true">{t("common", "language")}</label>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
                aria-label={t("common", "language")}
              >
                <option value="vi">{t("common", "languageVietnamese")}</option>
                <option value="en">{t("common", "languageEnglish")}</option>
              </select>
            </div>
            <button
              className="account-toggle"
              type="button"
              aria-expanded={accountPanelOpen}
              aria-controls={accountPanelOpen ? "account-panel" : undefined}
              onClick={() => setAccountPanelOpen((open) => !open)}
            >
              <span aria-hidden="true">◎</span>
              <span className="account-toggle-label">
                {user ? getUserLabel(user) : t("common", "account")}
              </span>
            </button>
            {activeSection === "schedule" && (
              <button className="button button-primary top-add-button" type="button" onClick={() => setDialogSchedule(null)}>
                <span aria-hidden="true">＋</span> {t("common", "addSchedule")}
              </button>
            )}
          </div>
        </header>

        <div className="page-content page-section" key={sectionKey}>
          {activeSection === "overview" && (
            <OverviewPage schedules={schedules} financeSummary={financeSummary} onNavigate={(section) => { setActiveSection(section); setSectionKey((k) => k + 1); }} t={t} />
          )}
          {activeSection === "news" && <NewsPage t={t} />}
          {activeSection === "finance" && (
            <FinancePage entries={financeEntries} storageError={financeStorageError} disabled={false} onCreate={createFinanceEntry} onDelete={deleteFinanceEntry} t={t} />
          )}
          {activeSection === "converter" && <FileConverterPage t={t} />}
          {activeSection === "scanner" && <VirusScannerPage />}

          {activeSection === "schedule" && (
            <>
          <section className="welcome-row">
            <div>
              <p className="eyebrow">{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p>
              <h1>{t("schedule", "welcomeTitle1")}<br className="mobile-break" />{t("schedule", "welcomeTitle2")}</h1>
              <p className="welcome-subtitle">{t("schedule", "welcomeSubtitle")}</p>
            </div>
            <div className="orbit-card" aria-hidden="true">
              <span className="orbit-caption">{t("schedule", "orbitCaption")}</span>
            </div>
          </section>

          {(storageError || (!initialLoad.ok && rawRecovery)) && (
            <section className="storage-warning" role="alert">
              <span className="warning-icon" aria-hidden="true">!</span>
              <div className="warning-copy">
                <strong>{t("schedule", "storageWarningTitle")}</strong>
                <p>{storageError || t("schedule", "storageWarningBody")}</p>
              </div>
              {rawRecovery !== null && <button className="button button-secondary" type="button" onClick={recoverRawData}>{t("schedule", "recoverBackupBtn")}</button>}
              {!initialLoad.ok && <button className="text-button danger-text" type="button" onClick={resetDamagedData}>{t("schedule", "resetDamagedBtn")}</button>}
            </section>
          )}

          <section className="calendar-panel" aria-labelledby="calendar-heading">
            <div className="calendar-topline">
              <div className="calendar-title-wrap">
                <span className="section-mark" aria-hidden="true" />
                <div>
                  <p className="eyebrow">{t("schedule", "calendarTitle")}</p>
                  <h2 id="calendar-heading">{headerTitle}</h2>
                </div>
              </div>
              <div className="view-switch" role="group" aria-label="Chế độ xem lịch">
                {(["day", "month", "year"] as CalendarView[]).map((item) => (
                  <button type="button" key={item} aria-pressed={view === item} className={view === item ? "view-button is-selected" : "view-button"} onClick={() => changeView(item)}>
                    {item === "day" ? t("schedule", "viewDay") : item === "month" ? t("schedule", "viewMonth") : t("schedule", "viewYear")}
                  </button>
                ))}
              </div>
            </div>

            <div className="calendar-toolbar">
              <div className="date-nav">
                <button className="icon-button" type="button" aria-label={t("schedule", "backStep")} onClick={() => shiftDate(-1)}>‹</button>
                <button className="icon-button" type="button" aria-label={t("schedule", "forwardStep")} onClick={() => shiftDate(1)}>›</button>
                <button className="button button-secondary today-button" type="button" onClick={() => setSelectedDate(today)}>{t("common", "today")}</button>
                <label className="date-input-wrap">
                  <span className="visually-hidden">{t("schedule", "selectDateAria")}</span>
                  <input aria-label={t("schedule", "selectDateAria")} type="date" value={selectedDate} onChange={(event) => {
                    if (parseDateKey(event.target.value)) setSelectedDate(event.target.value);
                  }} />
                </label>
              </div>
              <p className="timezone-note"><span aria-hidden="true">◷</span> {t("schedule", "timezoneNote", { timezone })}</p>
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
                  <span><i className="event-dot task" aria-hidden="true" /> {t("schedule", "weekdayTask")}</span>
                  <span><i className="event-dot event" aria-hidden="true" /> {t("schedule", "weekdayEvent")}</span>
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
                  <h2 id="agenda-heading">{t("schedule", "agendaCaption")}</h2>
                </div>
                <span className="agenda-count">{daySchedules.length.toString().padStart(2, "0")} <span>{t("schedule", "agendaCount")}</span></span>
              </div>
              {daySchedules.length === 0 ? (
                <div className="empty-agenda">
                  <span className="empty-icon" aria-hidden="true">✳</span>
                  <div><strong>{t("schedule", "emptyAgendaTitle")}</strong><p>{t("schedule", "emptyAgendaBody")}</p></div>
                  <button className="button button-secondary" type="button" onClick={() => setDialogSchedule(null)}>{t("schedule", "emptyAgendaBtn")}</button>
                </div>
              ) : (
                <ul className="agenda-list">
                  {daySchedules.map((scheduleItem) => {
                    const completed = scheduleItem.completedDates.includes(selectedDate);
                    return (
                      <li className={`agenda-item${completed ? " is-complete" : ""}`} key={scheduleItem.id}>
                        <button
                          className={`completion-button${completed ? " is-checked" : ""}`}
                          type="button"
                          disabled={false}
                          aria-label={`${completed ? t("schedule", "markComplete") : t("schedule", "markIncomplete")}: ${scheduleItem.title}`}
                          aria-pressed={completed}
                          onClick={() => toggleCompletion(scheduleItem, selectedDate)}
                        >
                          {completed && <span aria-hidden="true">✓</span>}
                        </button>
                        <div className="agenda-time">{formatTime(scheduleItem.startTime)}<span>{formatTime(scheduleItem.endTime)}</span></div>
                        <div className={`agenda-card ${scheduleItem.kind}`}>
                          <div className="agenda-card-top">
                            <span className={`type-label ${scheduleItem.kind}`}>{scheduleItem.kind === "task" ? t("schedule", "typeTask") : t("schedule", "typeEvent")}</span>
                            <div className="card-actions">
                              <button type="button" className="card-action" disabled={false} aria-label={`Sửa ${scheduleItem.title}`} onClick={() => setDialogSchedule(scheduleItem)}>{t("common", "edit")}</button>
                              <button type="button" className="card-action delete-action" disabled={false} aria-label={`Xóa ${scheduleItem.title}`} onClick={() => deleteSchedule(scheduleItem)}>{t("common", "delete")}</button>
                            </div>
                          </div>
                          <h3>{scheduleItem.title}</h3>
                          {scheduleItem.notes && <p className="agenda-notes">{scheduleItem.notes}</p>}
                          <div className="agenda-card-footer">
                            {scheduleItem.repeat !== "none" && <span className="repeat-label"><span aria-hidden="true">↻</span> {repeatLabel(scheduleItem.repeat)}</span>}
                            {scheduleItem.reminderMinutes !== null && <span className="reminder-label"><span aria-hidden="true">◷</span> {scheduleItem.reminderMinutes === 0 ? t("schedule", "reminderOnTime") : t("schedule", "reminderMinutes", { minutes: scheduleItem.reminderMinutes })}</span>}
                            {completed && <span className="completed-label">{t("common", "completed")}</span>}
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
                <div className="focus-card-top"><span className="focus-spark" aria-hidden="true">✦</span><span>{t("schedule", "focusTitle")}</span></div>
                <p className="focus-quote">{t("schedule", "focusQuote")}</p>
                <div className="focus-divider" />
                <div className="focus-date-line"><span className="focus-date-number">{parseDateKey(selectedDate)!.day}</span><div><strong>{new Intl.DateTimeFormat("vi-VN", { month: "long" }).format(new Date(selectedParts.year, selectedParts.month - 1, 1))}</strong><span>{selectedParts.year}</span></div></div>
                <p className="focus-smallprint">{t("schedule", "focusSmallprint")}</p>
              </section>
              <section className="local-info-card">
                <div className="local-info-icon" aria-hidden="true">⌂</div>
                <div><strong>{t("schedule", "localInfoTitle")}</strong><p>{t("schedule", "localInfoBody")}</p></div>
                <span className="local-status">{t("common", "localOnly")}</span>
              </section>
              {notificationPermission !== "granted" && (
                <button className="notification-setup" type="button" onClick={enableNotifications}>
                  <span className="notification-setup-icon" aria-hidden="true">♧</span>
                  <span><strong>{notificationPermission === "denied" ? t("schedule", "notificationSetupTitleDenied") : t("schedule", "notificationSetupTitleGranted")}</strong><small>{notificationPermission === "denied" ? t("schedule", "notificationHintDenied") : t("schedule", "notificationHintGranted")}</small></span>
                  <span className="notification-arrow" aria-hidden="true">›</span>
                </button>
              )}
            </aside>
          </div>
          <footer className="page-footer"><span>{t("common", "footer")}</span><span>{t("common", "timezoneNote", { timezone })}</span></footer>
            </>
          )}
        </div>
      </main>

      <footer className="app-footer" aria-label="Thông tin tác giả">
        <div className="app-footer-content">
          <span className="app-footer-producer">{t("common", "producedBy")} <strong>{t("common", "author")}</strong></span>
          <div className="app-footer-contacts">
            <span className="app-footer-label">{t("common", "contact")}</span>
            <a className="app-footer-link" href="https://www.facebook.com/share/1LZMrtTTdY/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer">{t("common", "facebook")}</a>
            <a className="app-footer-link" href="mailto:phamminhpnhm270709@gmail.com">{t("common", "gmail")}</a>
            <a className="app-footer-link" href="https://github.com/PhamMinh277" target="_blank" rel="noopener noreferrer">{t("common", "github")}</a>
          </div>
          <div className="app-footer-policies">
            <button type="button" className="app-footer-link" onClick={() => setPolicyDialogOpen(true)}>
              {t("common", "privacyPolicy")}
            </button>
            <button type="button" className="app-footer-link" onClick={() => setPolicyDialogOpen(true)}>
              {t("common", "termsOfService")}
            </button>
          </div>
        </div>
      </footer>

      <div className="status-toast" role="status" aria-live="polite" aria-atomic="true">
        {toast && <><span>{toast}</span><button type="button" aria-label={t("common", "close")} onClick={() => setToast("")}>×</button></>}
      </div>
      <section className="reminder-region" role="region" aria-label="Lời nhắc trong ứng dụng" aria-live="polite">
        {reminders.map((reminder) => (
          <div className="reminder-toast" key={reminder.id}>
            <span className="reminder-toast-icon" aria-hidden="true">◷</span>
            <div><strong>{t("common", "notificationsTitle")}</strong><p>{reminder.title}</p>{reminder.message && <small>{reminder.message}</small>}</div>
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
          t={t}
        />
      )}
      {accountPanelOpen && (
        <AccountPanel
          open={accountPanelOpen}
          onClose={() => setAccountPanelOpen(false)}
          t={t}
        />
      )}
      {policyDialogOpen && (
        <PolicyDialog open={policyDialogOpen} onClose={() => setPolicyDialogOpen(false)} t={t} />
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






