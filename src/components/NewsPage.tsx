import { useEffect, useState } from "react";
import { fetchNews, type NewsItem, type NewsResponse } from "../services/news";

const emptyResponse: NewsResponse = {
  items: [],
  sources: [
    { name: "VnExpress", ok: false },
    { name: "Tuổi Trẻ", ok: false },
    { name: "VTV", ok: false },
  ],
};

export default function NewsPage() {
  const [response, setResponse] = useState<NewsResponse>(emptyResponse);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const DAILY_REFRESH_MS = 24 * 60 * 60 * 1000;

  useEffect(() => {
    const timer = window.setInterval(() => setReloadKey((key) => key + 1), DAILY_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void fetchNews(controller.signal)
      .then(setResponse)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Không thể tải tin RSS.");
          setResponse(emptyResponse);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  return (
    <div className="module-page news-page">
      <section className="module-hero">
        <div>
          <p className="eyebrow">M SYSTEM · TIN TỨC</p>
          <h1>Thế giới đang chuyển động.</h1>
          <p className="module-subtitle">Tin RSS công khai từ những nguồn bạn chọn, không có tiêu đề dựng sẵn.</p>
        </div>
        <div className="module-hero-art news-art" aria-hidden="true"><span>✦</span></div>
      </section>

      <section className="news-panel" aria-labelledby="news-heading">
        <div className="module-panel-heading news-heading">
          <div><p className="eyebrow">TIN MỚI NHẤT</p><h2 id="news-heading">Bản tin của bạn</h2></div>
          <button className="button button-secondary" type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}>
            {loading ? "Đang tải…" : "↻ Tải lại"}
          </button>
        </div>
        <div className="news-sources" aria-label="Nguồn tin">
          {response.sources.map((source) => (
            <span className={`source-pill${source.ok ? " is-online" : ""}`} key={source.name}>
              <i aria-hidden="true" />{source.name}{source.ok ? "" : " · chưa kết nối"}
            </span>
          ))}
        </div>
        {loading && <p className="news-status" role="status">Đang lấy tin từ RSS…</p>}
        {!loading && error && (
          <div className="news-error" role="alert">
            <span aria-hidden="true">!</span>
            <div><strong>Chưa tải được bản tin</strong><p>{error}</p></div>
          </div>
        )}
        {!loading && !error && response.items.length === 0 && (
          <div className="news-empty">
            <strong>Chưa có tin để hiển thị.</strong>
            <p>Máy chủ chưa trả về bài viết mới. Hãy thử lại sau.</p>
          </div>
        )}
        {response.items.length > 0 && (
          <ul className="news-list">
            {response.items.map((item) => <NewsCard item={item} key={item.id} />)}
          </ul>
        )}
      </section>
      <p className="news-attribution">Nội dung thuộc các đơn vị xuất bản. Mở bài viết gốc để xem đầy đủ.</p>
    </div>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <li className="news-card">
      <div className="news-card-meta">
        <span>{item.source}</span>
        {item.publishedAt && <time dateTime={item.publishedAt}>{formatPublishedAt(item.publishedAt)}</time>}
      </div>
      <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
      {item.summary && <p>{item.summary}</p>}
      <a className="news-read-link" href={item.url} target="_blank" rel="noopener noreferrer">Đọc bài gốc <span aria-hidden="true">↗</span></a>
    </li>
  );
}

function formatPublishedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Mới cập nhật"
    : new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
