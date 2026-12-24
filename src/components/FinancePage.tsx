import { useMemo, useState, type FormEvent } from "react";
import { localDateKey } from "../domain/dates";
import { summarizeFinance, type FinanceEntry, type FinanceKind } from "../domain/finance";

interface FinancePageProps {
  entries: FinanceEntry[];
  storageError: string;
  disabled?: boolean;
  onCreate: (entry: Omit<FinanceEntry, "id" | "updatedAt">) => void;
  onDelete: (entry: FinanceEntry) => void;
}

const categories: Record<FinanceKind, string[]> = {
  income: ["Lương", "Thưởng", "Đầu tư", "Khác"],
  expense: ["Ăn uống", "Nhà ở", "Di chuyển", "Sức khỏe", "Mua sắm", "Khác"],
};

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

export default function FinancePage({ entries, storageError, disabled = false, onCreate, onDelete }: FinancePageProps) {
  const [kind, setKind] = useState<FinanceKind>("expense");
  const [month, setMonth] = useState(() => localDateKey().slice(0, 7));
  const [formError, setFormError] = useState("");
  const summary = useMemo(() => summarizeFinance(entries, month), [entries, month]);
  const monthEntries = useMemo(
    () => entries.filter((entry) => entry.date.startsWith(`${month}-`)).sort((a, b) => b.date.localeCompare(a.date)),
    [entries, month],
  );

  function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    const title = String(data.get("title") ?? "").trim();
    const category = String(data.get("category") ?? "");
    const date = String(data.get("date") ?? "");
    if (!Number.isSafeInteger(amount) || amount <= 0 || !title || !category || !date) {
      setFormError("Hãy kiểm tra số tiền, tên giao dịch, danh mục và ngày.");
      return;
    }
    onCreate({ title, amount, kind, category, date });
    form.reset();
    setFormError("");
  }

  return (
    <div className="module-page finance-page">
      <section className="module-hero">
        <div>
          <p className="eyebrow">M SYSTEM · TÀI CHÍNH</p>
          <h1>Tiền bạc, rõ ràng hơn.</h1>
          <p className="module-subtitle">Ghi thu chi thủ công, theo dõi dòng tiền của riêng bạn.</p>
        </div>
        <div className="module-hero-art finance-art" aria-hidden="true"><span>₫</span></div>
      </section>

      {storageError && <p className="module-warning" role="alert">{storageError} Dữ liệu cũ chưa bị ghi đè.</p>}

      <section className="finance-summary" aria-label={`Tổng kết tài chính tháng ${month}`}>
        <article className="summary-card balance-card">
          <span>SỐ DƯ RÒNG</span>
          <strong>{currency.format(summary.balance)}</strong>
          <small>Thu nhập trừ chi tiêu trong tháng</small>
        </article>
        <article className="summary-card">
          <span>THU NHẬP</span>
          <strong>{currency.format(summary.income)}</strong>
          <small>Tổng khoản tiền vào</small>
        </article>
        <article className="summary-card">
          <span>CHI TIÊU</span>
          <strong>{currency.format(summary.expense)}</strong>
          <small>Tổng khoản tiền ra</small>
        </article>
      </section>

      <div className="finance-layout">
        <section className="finance-panel" aria-labelledby="finance-form-heading">
          <div className="module-panel-heading">
            <div><p className="eyebrow">GHI NHẬN</p><h2 id="finance-form-heading">Thêm giao dịch</h2></div>
          </div>
          <div className="finance-kind-switch" role="group" aria-label="Loại giao dịch">
            <button type="button" disabled={disabled} className={kind === "expense" ? "is-selected" : ""} aria-pressed={kind === "expense"} onClick={() => setKind("expense")}>Chi tiêu</button>
            <button type="button" disabled={disabled} className={kind === "income" ? "is-selected" : ""} aria-pressed={kind === "income"} onClick={() => setKind("income")}>Thu nhập</button>
          </div>
          <form className="finance-form" onSubmit={submitEntry}>
            <label>
              Tên giao dịch
              <input name="title" type="text" required maxLength={100} disabled={disabled} placeholder="Ví dụ: Tiền điện tháng này" />
            </label>
            <label>
              Số tiền (VND)
              <input name="amount" type="number" required min="1" step="1" inputMode="numeric" disabled={disabled} placeholder="0" />
            </label>
            <label>
              Danh mục
              <select name="category" required defaultValue={categories[kind][0]} key={kind} disabled={disabled}>
                {categories[kind].map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label>
              Ngày giao dịch
              <input name="date" type="date" required defaultValue={localDateKey()} disabled={disabled} />
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <button className="button button-primary" type="submit" disabled={disabled}>Lưu giao dịch</button>
          </form>
          <p className="finance-privacy-note"><span aria-hidden="true">⌂</span> Không kết nối ngân hàng. Bạn tự nhập và kiểm soát dữ liệu.</p>
        </section>

        <section className="finance-panel transaction-panel" aria-labelledby="transactions-heading">
          <div className="module-panel-heading">
            <div><p className="eyebrow">SỔ GIAO DỊCH</p><h2 id="transactions-heading">Thu chi gần đây</h2></div>
            <label className="month-filter">Tháng
              <input aria-label="Lọc giao dịch theo tháng" type="month" value={month} onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value);
              }} />
            </label>
          </div>
          {monthEntries.length === 0 ? (
            <div className="finance-empty">
              <span aria-hidden="true">◌</span>
              <strong>Chưa có giao dịch trong tháng này.</strong>
              <p>Thêm khoản thu hoặc chi để bắt đầu theo dõi.</p>
            </div>
          ) : (
            <ul className="transaction-list">
              {monthEntries.map((entry) => (
                <li className="transaction-item" key={entry.id}>
                  <span className={`transaction-kind-icon ${entry.kind}`} aria-hidden="true">{entry.kind === "income" ? "↙" : "↗"}</span>
                  <div className="transaction-copy">
                    <strong>{entry.title}</strong>
                    <span>{entry.category} · {new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short" }).format(new Date(`${entry.date}T12:00:00`))}</span>
                  </div>
                  <strong className={`transaction-amount ${entry.kind}`}>{entry.kind === "income" ? "+" : "−"}{currency.format(entry.amount)}</strong>
                  <button className="transaction-delete" type="button" disabled={disabled} aria-label={`Xóa giao dịch ${entry.title}`} onClick={() => onDelete(entry)}>×</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
