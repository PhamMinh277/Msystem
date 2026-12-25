import type { FinanceSummary } from "../domain/finance";
import type { Schedule } from "../domain/types";

interface OverviewPageProps {
  schedules: Schedule[];
  financeSummary: FinanceSummary;
  onNavigate: (section: "news" | "schedule" | "finance") => void;
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

export default function OverviewPage({ schedules, financeSummary, onNavigate, t }: OverviewPageProps) {
  return (
    <div className="module-page overview-page">
      <section className="module-hero overview-hero">
        <div>
          <p className="eyebrow">{t("overview", "eyebrow")}</p>
          <h1>{t("overview", "heroTitle1")}<br />{t("overview", "heroTitle2")}</h1>
          <p className="module-subtitle">{t("overview", "heroSubtitle")}</p>
        </div>
        <div className="module-hero-art overview-art" aria-hidden="true"><span>M</span></div>
      </section>

      <section className="overview-focus" aria-labelledby="overview-focus-heading">
        <div className="overview-focus-copy">
          <p className="eyebrow">{t("overview", "todayEyebrow")}</p>
          <h2 id="overview-focus-heading">{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</h2>
          <p>{schedules.length === 1 ? t("overview", "todayOne") : t("overview", "todayMany", { count: schedules.length })} {t("overview", "todayForward")}</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => onNavigate("schedule")}>{t("overview", "openSchedule")} <span aria-hidden="true">→</span></button>
      </section>

      <section className="ecosystem-grid" aria-label="Các tiện ích MSystem">
        <button className="ecosystem-card ecosystem-news" type="button" onClick={() => onNavigate("news")}>
          <span className="ecosystem-icon" aria-hidden="true">✦</span>
          <span className="ecosystem-label">{t("overview", "ecosystemLabelNews")}</span>
          <strong>{t("overview", "ecosystemNews")}</strong>
          <span className="ecosystem-description">{t("overview", "ecosystemNewsDesc")}</span>
          <span className="ecosystem-link">{t("overview", "ecosystemLinkNews")} <i aria-hidden="true">↗</i></span>
        </button>
        <button className="ecosystem-card ecosystem-schedule" type="button" onClick={() => onNavigate("schedule")}>
          <span className="ecosystem-icon" aria-hidden="true">◷</span>
          <span className="ecosystem-label">{t("overview", "ecosystemLabelSchedule")}</span>
          <strong>{t("overview", "ecosystemSchedule")}</strong>
          <span className="ecosystem-description">{t("overview", "ecosystemScheduleDesc")}</span>
          <span className="ecosystem-link">{t("overview", "ecosystemLinkSchedule")} <i aria-hidden="true">↗</i></span>
        </button>
        <button className="ecosystem-card ecosystem-finance" type="button" onClick={() => onNavigate("finance")}>
          <span className="ecosystem-icon" aria-hidden="true">₫</span>
          <span className="ecosystem-label">{t("overview", "ecosystemLabelFinance")}</span>
          <strong>{t("overview", "ecosystemFinance")}</strong>
          <span className="ecosystem-description">{t("overview", "ecosystemFinanceDesc", { balance: currency.format(financeSummary.balance) })}</span>
          <span className="ecosystem-link">{t("overview", "ecosystemLinkFinance")} <i aria-hidden="true">↗</i></span>
        </button>
      </section>

      <p className="overview-note"><span aria-hidden="true">✧</span> {t("overview", "note")}</p>
    </div>
  );
}
