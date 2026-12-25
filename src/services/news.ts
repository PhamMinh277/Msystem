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

export async function fetchNews(signal: AbortSignal): Promise<NewsResponse> {
  const results = await Promise.all(feeds.map((feed) => loadFeed(feed, signal)));
  const sources = results.map(({ name, ok }) => ({ name, ok }));
  const items = results
    .flatMap((result) => result.items)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  return { items, sources };
}

async function loadFeed(feed: (typeof feeds)[number], signal: AbortSignal): Promise<{
  name: (typeof feeds)[number]["name"];
  ok: boolean;
  items: NewsItem[];
}> {
  try {
    const proxyUrl = CORS_PROXY + encodeURIComponent(feed.url);
    const result = await fetch(proxyUrl, {
      signal,
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!result.ok) throw new Error(`RSS feed returned ${result.status}`);
    const xml = await result.text();
    const items = parseRSS(xml, feed.name).slice(0, 30);
    return { name: feed.name, ok: true, items };
  } catch {
    return { name: feed.name, ok: false, items: [] };
  }
}

function parseRSS(xml: string, source: (typeof feeds)[number]["name"]): NewsItem[] {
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
}
