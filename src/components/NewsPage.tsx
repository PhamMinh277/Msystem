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

export default function NewsPage({ t }: { t: (section: string, key: string, vars?: Record<string, string | number>) => string }) {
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
          setError(reason instanceof Error ? reason.message : t("news", "errorBody"));
          setResponse(emptyResponse);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey, t]);

  return (
    <div className="module-page news-page">
      <section className="module-hero">
        <div>
          <p className="eyebrow">{t("news", "eyebrow")}</p>
          <h1>{t("news", "heroTitle")}</h1>
          <p className="module-subtitle">{t("news", "heroSubtitle")}</p>
        </div>
        <div className="module-hero-art news-art" aria-hidden="true"><span>✦</span></div>
      </section>

      <section className="news-panel" aria-labelledby="news-heading">
        <div className="module-panel-heading news-heading">
          <div><p className="eyebrow">{t("news", "latestNews")}</p><h2 id="news-heading">{t("news", "yourNews")}</h2></div>
          <button className="button button-secondary" type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}>
            {loading ? t("news", "loading") : "↻ " + t("news", "reload")}
          </button>
        </div>
        <div className="news-sources" aria-label="Nguồn tin">
          {response.sources.map((source) => (
            <span className={`source-pill${source.ok ? " is-online" : ""}`} key={source.name}>
              <i aria-hidden="true" />{source.name}{source.ok ? "" : " · " + t("news", "sourceOffline")}
            </span>
          ))}
        </div>
        {loading && <p className="news-status" role="status">{t("news", "loading")}</p>}
        {!loading && error && (
          <div className="news-error" role="alert">
            <span aria-hidden="true">!</span>
            <div><strong>{t("news", "errorTitle")}</strong><p>{error}</p></div>
          </div>
        )}
        {!loading && !error && response.items.length === 0 && (
          <div className="news-empty">
            <strong>{t("news", "emptyTitle")}</strong>
            <p>{t("news", "emptyBody")}</p>
          </div>
        )}
        {response.items.length > 0 && (
          <ul className="news-list">
            {response.items.map((item) => <NewsCard item={item} key={item.id} t={t} />)}
          </ul>
        )}
      </section>
      <p className="news-attribution">{t("news", "attribution")}</p>
    </div>
  );
}

function NewsCard({ item, t }: { item: NewsItem; t: (section: string, key: string, vars?: Record<string, string | number>) => string }) {
  return (
    <li className="news-card">
      <div className="news-card-meta">
        <span>{item.source}</span>
        {item.publishedAt && <time dateTime={item.publishedAt}>{formatPublishedAt(item.publishedAt)}</time>}
      </div>
      <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
      {item.summary && <p>{item.summary}</p>}
      <a className="news-read-link" href={item.url} target="_blank" rel="noopener noreferrer">{t("news", "readOriginal")} <span aria-hidden="true">↗</span></a>
    </li>
  );
}

function formatPublishedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Mới cập nhật"
    : new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
