import { useMemo, useState, type FormEvent } from "react";
import { localDateKey } from "../domain/dates";
import { summarizeFinance, type FinanceEntry, type FinanceKind } from "../domain/finance";

interface FinancePageProps {
  entries: FinanceEntry[];
  storageError: string;
  disabled?: boolean;
  onCreate: (entry: Omit<FinanceEntry, "id" | "updatedAt">) => void;
  onDelete: (entry: FinanceEntry) => void;
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}

const categories: Record<FinanceKind, string[]> = {
  income: ["Lương", "Thưởng", "Đầu tư", "Khác"],
  expense: ["Ăn uống", "Nhà ở", "Di chuyển", "Sức khỏe", "Mua sắm", "Khác"],
};

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

export default function FinancePage({ entries, storageError, disabled = false, onCreate, onDelete, t }: FinancePageProps) {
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
      setFormError(t("finance", "errorValidate"));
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
          <p className="eyebrow">{t("finance", "eyebrow")}</p>
          <h1>{t("finance", "heroTitle")}</h1>
          <p className="module-subtitle">{t("finance", "heroSubtitle")}</p>
        </div>
        <div className="module-hero-art finance-art" aria-hidden="true"><span>₫</span></div>
      </section>

      {storageError && <p className="module-warning" role="alert">{storageError} {t("finance", "warningBody")}</p>}

      <section className="finance-summary" aria-label={t("finance", "summaryTitle", { month })}>
        <article className="summary-card balance-card">
          <span>{t("finance", "balance")}</span>
          <strong>{currency.format(summary.balance)}</strong>
          <small>{t("finance", "balanceSub")}</small>
        </article>
        <article className="summary-card">
          <span>{t("finance", "income")}</span>
          <strong>{currency.format(summary.income)}</strong>
          <small>{t("finance", "incomeSub")}</small>
        </article>
        <article className="summary-card">
          <span>{t("finance", "expense")}</span>
          <strong>{currency.format(summary.expense)}</strong>
          <small>{t("finance", "expenseSub")}</small>
        </article>
      </section>

      <div className="finance-layout">
        <section className="finance-panel" aria-labelledby="finance-form-heading">
          <div className="module-panel-heading">
            <div><p className="eyebrow">{t("finance", "record")}</p><h2 id="finance-form-heading">{t("finance", "addTransaction")}</h2></div>
          </div>
          <div className="finance-kind-switch" role="group" aria-label={t("finance", "transactionType")}>
            <button type="button" disabled={disabled} className={kind === "expense" ? "is-selected" : ""} aria-pressed={kind === "expense"} onClick={() => setKind("expense")}>{t("finance", "expenseKind")}</button>
            <button type="button" disabled={disabled} className={kind === "income" ? "is-selected" : ""} aria-pressed={kind === "income"} onClick={() => setKind("income")}>{t("finance", "incomeKind")}</button>
          </div>
          <form className="finance-form" onSubmit={submitEntry}>
            <label>
              {t("finance", "transactionName")}
              <input name="title" type="text" required maxLength={100} disabled={disabled} placeholder={t("finance", "transactionNamePlaceholder")} />
            </label>
            <label>
              {t("finance", "amount")}
              <input name="amount" type="number" required min="1" step="1" inputMode="numeric" disabled={disabled} placeholder={t("finance", "amountPlaceholder")} />
            </label>
            <label>
              {t("finance", "category")}
              <select name="category" required defaultValue={categories[kind][0]} key={kind} disabled={disabled}>
                {categories[kind].map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label>
              {t("finance", "transactionDate")}
              <input name="date" type="date" required defaultValue={localDateKey()} disabled={disabled} />
            </label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <button className="button button-primary" type="submit" disabled={disabled}>{t("finance", "saveTransaction")}</button>
          </form>
          <p className="finance-privacy-note"><span aria-hidden="true">⌂</span> {t("finance", "privacyNote")}</p>
        </section>

        <section className="finance-panel transaction-panel" aria-labelledby="transactions-heading">
          <div className="module-panel-heading">
            <div><p className="eyebrow">{t("finance", "historyTitle")}</p><h2 id="transactions-heading">{t("finance", "historySubtitle")}</h2></div>
            <label className="month-filter">{t("finance", "month")}
              <input aria-label="Lọc giao dịch theo tháng" type="month" value={month} onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setMonth(event.target.value);
              }} />
            </label>
          </div>
          {monthEntries.length === 0 ? (
            <div className="finance-empty">
              <span aria-hidden="true">◌</span>
              <strong>{t("finance", "noTransaction")}</strong>
              <p>{t("finance", "noTransactionBody")}</p>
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
