export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: "VnExpress" | "Tuổi Trẻ" | "VTV";
  publishedAt: string | null;
}

export interface NewsResponse {
  items: NewsItem[];
  sources: Array<{ name: NewsItem["source"]; ok: boolean }>;
}

const feeds = [
  { name: "VnExpress", url: "https://vnexpress.net/rss/tin-moi-nhat.rss" },
  { name: "Tuổi Trẻ", url: "https://tuoitre.vn/rss/tin-moi-nhat.rss" },
  { name: "VTV", url: "https://vtv.vn/rss/home.rss" },
] as const;

const CORS_PROXY = "https://api.allorigins.win/raw?url=";
const FEED_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_KEY = "msystem_news_cache";

interface NewsCache {
  ts: number;
  response: NewsResponse;
}

function getCached(): NewsResponse | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cache: NewsCache = JSON.parse(raw);
    if (Date.now() - cache.ts > CACHE_TTL_MS) return null;
    return cache.response;
  } catch {
    return null;
  }
}

function setCached(response: NewsResponse): void {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), response }));
  } catch {
    // ignore quota errors
  }
}

async function fetchOne(feed: (typeof feeds)[number], signal: AbortSignal) {
  const proxyUrl = CORS_PROXY + encodeURIComponent(feed.url);
  const result = await fetch(proxyUrl, {
    signal,
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
  });
  if (!result.ok) return { name: feed.name, ok: false, items: [] as NewsItem[] };
  const xml = await result.text();
  return { name: feed.name, ok: true, items: parseRSS(xml, feed.name).slice(0, 30) };
}

export async function fetchNews(signal: AbortSignal): Promise<NewsResponse> {
  const cached = getCached();
  if (cached) return cached;

  const controller = new AbortController();
  const combined = AbortSignal.any([signal, controller.signal]);
  const timeoutId = setTimeout(() => controller.abort(), FEED_TIMEOUT_MS);

  const settled = await Promise.allSettled(
    feeds.map((feed) => fetchOne(feed, combined))
  );

  clearTimeout(timeoutId);

  const results: Array<{ name: (typeof feeds)[number]["name"]; ok: boolean; items: NewsItem[] }> = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") {
      results.push(r.value);
    } else {
      results.push({ name: feeds[i].name, ok: false, items: [] });
    }
  });

  const sources = results.map((r) => ({ name: r.name, ok: r.ok }));
  const items = results
    .flatMap((r) => r.items)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  const response = { items, sources };
  setCached(response);
  return response;
}

function parseRSS(xml: string, source: (typeof feeds)[number]["name"]): NewsItem[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, "application/xml");
    const itemEls = doc.querySelectorAll("item");
    const items: NewsItem[] = [];
    itemEls.forEach((el) => {
      const title = el.querySelector("title")?.textContent?.trim() || "";
      const link = el.querySelector("link")?.textContent?.trim() || "";
      const description = el.querySelector("description")?.textContent?.trim() || "";
      const pubDate = el.querySelector("pubDate")?.textContent?.trim() || "";
      if (!title || !link) return;
      const published = pubDate ? new Date(pubDate) : null;
      const publishedAt = published && !Number.isNaN(published.getTime()) ? published.toISOString() : null;
      items.push({
        id: link,
        title: title.slice(0, 240),
        summary: description.slice(0, 420),
        url: link,
        source,
        publishedAt,
      });
    });
    return items;
  } catch {
    return [];
  }
}
