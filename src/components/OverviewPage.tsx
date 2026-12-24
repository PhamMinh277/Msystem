import type { FinanceSummary } from "../domain/finance";
import type { Schedule } from "../domain/types";

interface OverviewPageProps {
  schedules: Schedule[];
  financeSummary: FinanceSummary;
  onNavigate: (section: "news" | "schedule" | "finance") => void;
}

const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

export default function OverviewPage({ schedules, financeSummary, onNavigate }: OverviewPageProps) {
  return (
    <div className="module-page overview-page">
      <section className="module-hero overview-hero">
        <div>
          <p className="eyebrow">KHÔNG GIAN M SYSTEM</p>
          <h1>Mọi điều quan trọng,<br />trong một nhịp.</h1>
          <p className="module-subtitle">Lịch trình, tin tức và tài chính cùng hiện diện trong một không gian riêng.</p>
        </div>
        <div className="module-hero-art overview-art" aria-hidden="true"><span>M</span></div>
      </section>

      <section className="overview-focus" aria-labelledby="overview-focus-heading">
        <div className="overview-focus-copy">
          <p className="eyebrow">HÔM NAY</p>
          <h2 id="overview-focus-heading">{new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</h2>
          <p>{schedules.length === 1 ? "Bạn có 1 lịch trình đang lưu." : `Bạn có ${schedules.length} lịch trình đang lưu.`} Một bước nhỏ cũng là tiến về phía trước.</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => onNavigate("schedule")}>Mở lịch trình <span aria-hidden="true">→</span></button>
      </section>

      <section className="ecosystem-grid" aria-label="Các tiện ích MSystem">
        <button className="ecosystem-card ecosystem-news" type="button" onClick={() => onNavigate("news")}>
          <span className="ecosystem-icon" aria-hidden="true">✦</span>
          <span className="ecosystem-label">ĐỌC VÀ CẬP NHẬT</span>
          <strong>Tin tức</strong>
          <span className="ecosystem-description">RSS từ VnExpress, Tuổi Trẻ và VTV.</span>
          <span className="ecosystem-link">Mở bản tin <i aria-hidden="true">↗</i></span>
        </button>
        <button className="ecosystem-card ecosystem-schedule" type="button" onClick={() => onNavigate("schedule")}>
          <span className="ecosystem-icon" aria-hidden="true">◷</span>
          <span className="ecosystem-label">SẮP XẾP THỜI GIAN</span>
          <strong>Lịch trình</strong>
          <span className="ecosystem-description">Ngày, tháng, năm và lời nhắc quen thuộc.</span>
          <span className="ecosystem-link">Mở lịch <i aria-hidden="true">↗</i></span>
        </button>
        <button className="ecosystem-card ecosystem-finance" type="button" onClick={() => onNavigate("finance")}>
          <span className="ecosystem-icon" aria-hidden="true">₫</span>
          <span className="ecosystem-label">THEO DÕI DÒNG TIỀN</span>
          <strong>Tài chính</strong>
          <span className="ecosystem-description">{currency.format(financeSummary.balance)} số dư ròng tháng này.</span>
          <span className="ecosystem-link">Mở sổ thu chi <i aria-hidden="true">↗</i></span>
        </button>
      </section>

      <p className="overview-note"><span aria-hidden="true">✧</span> Dữ liệu của bạn thuộc về bạn. Chỉ đồng bộ lên Firebase sau khi bạn chủ động bật.</p>
    </div>
  );
}
