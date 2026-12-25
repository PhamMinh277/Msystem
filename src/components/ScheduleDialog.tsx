import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RepeatRule, Schedule, ScheduleDraft, ScheduleKind } from "../domain/types";

const repeatOptions: Array<{ value: RepeatRule; labelKey: string }> = [
  { value: "none", labelKey: "none" },
  { value: "daily", labelKey: "daily" },
  { value: "weekly", labelKey: "weekly" },
  { value: "monthly", labelKey: "monthly" },
  { value: "yearly", labelKey: "yearly" },
];

export default function ScheduleDialog({ initialDate, schedule, onClose, onSave, t }: {
  initialDate: string;
  schedule?: Schedule;
  onClose: () => void;
  onSave: (draft: ScheduleDraft) => void;
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const endTimeRef = useRef<HTMLInputElement>(null);
  const [formError, setFormError] = useState("");
  const [formErrorField, setFormErrorField] = useState<"title" | "endTime" | null>(null);
  const [kind, setKind] = useState<ScheduleKind>(schedule?.kind ?? "task");
  const [title, setTitle] = useState(schedule?.title ?? "");
  const [notes, setNotes] = useState(schedule?.notes ?? "");
  const [startDate, setStartDate] = useState(schedule?.startDate ?? initialDate);
  const [startTime, setStartTime] = useState(schedule?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(schedule?.endTime ?? "10:00");
  const [repeat, setRepeat] = useState<RepeatRule>(schedule?.repeat ?? "none");
  const [reminder, setReminder] = useState(
    schedule?.reminderMinutes === null || schedule?.reminderMinutes === undefined
      ? "none"
      : String(schedule.reminderMinutes),
  );

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (!d.open) d.showModal();
    titleRef.current?.focus();
    return () => {
      if (d.open) d.close();
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setFormError(t("scheduleDialog", "errorTitle"));
      setFormErrorField("title");
      titleRef.current?.focus();
      return;
    }
    if (endTime <= startTime) {
      setFormError(t("scheduleDialog", "errorEndTime"));
      setFormErrorField("endTime");
      endTimeRef.current?.focus();
      return;
    }
    setFormError("");
    setFormErrorField(null);
    onSave({
      title: title.trim(),
      notes: notes.trim(),
      kind,
      startDate,
      startTime,
      endTime,
      repeat,
      reminderMinutes: reminder === "none" ? null : Number(reminder),
    });
  }

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  const reminderOptions = [
    { value: "none", labelKey: "reminderNone" },
    { value: "0", labelKey: "reminderOnTime" },
    { value: "5", labelKey: "reminder5" },
    { value: "15", labelKey: "reminder15" },
    { value: "30", labelKey: "reminder30" },
    { value: "60", labelKey: "reminder60" },
  ];

  return (
    <dialog
      className="schedule-dialog"
      ref={dialogRef}
      aria-labelledby="schedule-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <div className="dialog-heading">
        <div>
          <p className="eyebrow">{schedule ? t("scheduleDialog", "updateTitle") : t("scheduleDialog", "createTitle")}</p>
          <h2 id="schedule-dialog-title">{schedule ? t("scheduleDialog", "updateHeading") : t("scheduleDialog", "createHeading")}</h2>
        </div>
        <button className="icon-button dialog-close" type="button" aria-label={t("common", "close")} onClick={close}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <form className="schedule-form" onSubmit={submit}>
        <fieldset className="kind-picker">
          <legend>{t("scheduleDialog", "kindLabel")}</legend>
          <label className={kind === "task" ? "kind-choice is-selected" : "kind-choice"}>
            <input type="radio" name="kind" value="task" checked={kind === "task"} onChange={() => setKind("task")} />
            <span className="kind-icon task-icon" aria-hidden="true">✓</span>
            <span><strong>{t("scheduleDialog", "kindTask")}</strong><small>{t("scheduleDialog", "kindTaskDesc")}</small></span>
          </label>
          <label className={kind === "event" ? "kind-choice is-selected" : "kind-choice"}>
            <input type="radio" name="kind" value="event" checked={kind === "event"} onChange={() => setKind("event")} />
            <span className="kind-icon event-icon" aria-hidden="true">◷</span>
            <span><strong>{t("scheduleDialog", "kindEvent")}</strong><small>{t("scheduleDialog", "kindEventDesc")}</small></span>
          </label>
        </fieldset>

        <div className="field">
          <label htmlFor="schedule-title">{t("scheduleDialog", "titleLabel")} <span aria-hidden="true">*</span></label>
          <input
            ref={titleRef}
            id="schedule-title"
            name="title"
            type="text"
            autoComplete="off"
            maxLength={100}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (formErrorField === "title" && event.target.value.trim()) {
                setFormError("");
                setFormErrorField(null);
              }
            }}
            required
            aria-describedby={formErrorField === "title" ? "schedule-form-error" : undefined}
            aria-invalid={formErrorField === "title"}
            placeholder={t("scheduleDialog", "titlePlaceholder")}
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="schedule-date">{t("scheduleDialog", "dateLabel")} <span aria-hidden="true">*</span></label>
            <input id="schedule-date" name="startDate" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="schedule-repeat">{t("scheduleDialog", "repeatLabel")}</label>
            <select id="schedule-repeat" name="repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as RepeatRule)}>
              {repeatOptions.map((option) => <option key={option.value} value={option.value}>{t("repeat", option.labelKey)}</option>)}
            </select>
          </div>
        </div>

        <div className="form-grid time-grid">
          <div className="field">
            <label htmlFor="schedule-start">{t("scheduleDialog", "startLabel")} <span aria-hidden="true">*</span></label>
            <input id="schedule-start" name="startTime" type="time" value={startTime} onChange={(event) => {
              setStartTime(event.target.value);
              if (formErrorField === "endTime" && endTime > event.target.value) {
                setFormError("");
                setFormErrorField(null);
              }
            }} required />
          </div>
          <div className="field">
            <label htmlFor="schedule-end">{t("scheduleDialog", "endLabel")} <span aria-hidden="true">*</span></label>
            <input ref={endTimeRef} id="schedule-end" name="endTime" type="time" value={endTime} onChange={(event) => {
              setEndTime(event.target.value);
              if (formErrorField === "endTime" && event.target.value > startTime) {
                setFormError("");
                setFormErrorField(null);
              }
            }} required aria-describedby={formErrorField === "endTime" ? "schedule-form-error" : undefined} aria-invalid={formErrorField === "endTime"} />
          </div>
        </div>
        <p className="field-error" id="schedule-form-error" aria-live="polite">{formError}</p>

        <div className="field">
          <label htmlFor="schedule-reminder">{t("scheduleDialog", "reminderLabel")}</label>
          <select id="schedule-reminder" name="reminderMinutes" value={reminder} onChange={(event) => setReminder(event.target.value)}>
            {reminderOptions.map((option) => <option key={option.value} value={option.value}>{t("scheduleDialog", option.labelKey)}</option>)}
          </select>
          <p className="field-hint">{t("scheduleDialog", "reminderHint")}</p>
        </div>

        <div className="field">
          <label htmlFor="schedule-notes">{t("scheduleDialog", "notesLabel")} <span className="optional-label">{t("scheduleDialog", "notesOptional")}</span></label>
          <textarea id="schedule-notes" name="notes" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("scheduleDialog", "notesPlaceholder")} />
        </div>

        <div className="dialog-actions">
          <button className="button button-quiet" type="button" onClick={close}>{t("common", "cancel")}</button>
          <button className="button button-primary" type="submit">{schedule ? t("scheduleDialog", "saveBtn") : t("scheduleDialog", "createBtn")}</button>
        </div>
      </form>
    </dialog>
  );
}
