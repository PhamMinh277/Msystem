import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RepeatRule, Schedule, ScheduleDraft, ScheduleKind } from "../domain/types";

interface ScheduleDialogProps {
  initialDate: string;
  schedule?: Schedule;
  onClose: () => void;
  onSave: (draft: ScheduleDraft) => void;
}

const repeatOptions: Array<{ value: RepeatRule; label: string }> = [
  { value: "none", label: "Không lặp" },
  { value: "daily", label: "Hằng ngày" },
  { value: "weekly", label: "Hằng tuần" },
  { value: "monthly", label: "Hằng tháng" },
  { value: "yearly", label: "Hằng năm" },
];

export default function ScheduleDialog({ initialDate, schedule, onClose, onSave }: ScheduleDialogProps) {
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
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    titleRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setFormError("Vui lòng nhập tên lịch.");
      setFormErrorField("title");
      titleRef.current?.focus();
      return;
    }
    if (endTime <= startTime) {
      setFormError("Giờ kết thúc cần muộn hơn giờ bắt đầu trong cùng ngày.");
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
          <p className="eyebrow">{schedule ? "CẬP NHẬT LỊCH" : "TẠO LỊCH MỚI"}</p>
          <h2 id="schedule-dialog-title">{schedule ? "Chỉnh sửa lịch" : "Thêm vào nhịp của bạn"}</h2>
        </div>
        <button className="icon-button dialog-close" type="button" aria-label="Đóng" onClick={close}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <form className="schedule-form" onSubmit={submit}>
        <fieldset className="kind-picker">
          <legend>Loại lịch</legend>
          <label className={kind === "task" ? "kind-choice is-selected" : "kind-choice"}>
            <input type="radio" name="kind" value="task" checked={kind === "task"} onChange={() => setKind("task")} />
            <span className="kind-icon task-icon" aria-hidden="true">✓</span>
            <span><strong>Việc cần làm</strong><small>Hoàn thành theo nhịp riêng</small></span>
          </label>
          <label className={kind === "event" ? "kind-choice is-selected" : "kind-choice"}>
            <input type="radio" name="kind" value="event" checked={kind === "event"} onChange={() => setKind("event")} />
            <span className="kind-icon event-icon" aria-hidden="true">◷</span>
            <span><strong>Sự kiện</strong><small>Một khoảng thời gian cụ thể</small></span>
          </label>
        </fieldset>

        <div className="field">
          <label htmlFor="schedule-title">Tên lịch <span aria-hidden="true">*</span></label>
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
            placeholder="Ví dụ: Đi bộ buổi sáng"
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="schedule-date">Ngày <span aria-hidden="true">*</span></label>
            <input id="schedule-date" name="startDate" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="schedule-repeat">Lặp lại</label>
            <select id="schedule-repeat" name="repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as RepeatRule)}>
              {repeatOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
        </div>

        <div className="form-grid time-grid">
          <div className="field">
            <label htmlFor="schedule-start">Bắt đầu <span aria-hidden="true">*</span></label>
            <input id="schedule-start" name="startTime" type="time" value={startTime} onChange={(event) => {
              setStartTime(event.target.value);
              if (formErrorField === "endTime" && endTime > event.target.value) {
                setFormError("");
                setFormErrorField(null);
              }
            }} required />
          </div>
          <div className="field">
            <label htmlFor="schedule-end">Kết thúc <span aria-hidden="true">*</span></label>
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
          <label htmlFor="schedule-reminder">Nhắc tôi trước</label>
          <select id="schedule-reminder" name="reminderMinutes" value={reminder} onChange={(event) => setReminder(event.target.value)}>
            <option value="none">Không nhắc</option>
            <option value="0">Đúng giờ</option>
            <option value="5">5 phút</option>
            <option value="15">15 phút</option>
            <option value="30">30 phút</option>
            <option value="60">1 giờ</option>
          </select>
          <p className="field-hint">Nhắc trong ứng dụng khi đang mở. Thông báo trên thiết bị cần được bật riêng.</p>
        </div>

        <div className="field">
          <label htmlFor="schedule-notes">Ghi chú <span className="optional-label">(không bắt buộc)</span></label>
          <textarea id="schedule-notes" name="notes" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Thêm một chút ngữ cảnh cho lịch này…" />
        </div>

        <div className="dialog-actions">
          <button className="button button-quiet" type="button" onClick={close}>Hủy</button>
          <button className="button button-primary" type="submit">{schedule ? "Lưu thay đổi" : "Tạo lịch"}</button>
        </div>
      </form>
    </dialog>
  );
}
