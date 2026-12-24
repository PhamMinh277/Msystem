import { XMLParser } from "fast-xml-parser";
import { onRequest } from "firebase-functions/v2/https";

const feeds = [
  { name: "VnExpress", url: "https://vnexpress.net/rss/tin-moi-nhat.rss", host: "vnexpress.net" },
  { name: "Tuổi Trẻ", url: "https://tuoitre.vn/rss/tin-moi-nhat.rss", host: "tuoitre.vn" },
  { name: "VTV", url: "https://vtv.vn/rss/home.rss", host: "vtv.vn" },
] as const;

const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  processEntities: true,
  parseTagValue: false,
  trimValues: true,
});

export const news = onRequest(
  { region: "asia-southeast1", cors: true, timeoutSeconds: 20, maxInstances: 2, memory: "256MiB" },
  async (request, response) => {
    if (request.method !== "GET") {
      response.set("Allow", "GET").status(405).json({ error: "method_not_allowed" });
      return;
    }

    response.set("Cache-Control", "public, max-age=300, s-maxage=300");
    const results = await Promise.all(feeds.map((feed) => loadFeed(feed)));
    const sources = results.map(({ name, ok }) => ({ name, ok }));
    const items = results
      .flatMap((result) => result.items)
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

    if (results.every((result) => !result.ok)) {
      response.status(502).json({ error: "feeds_unavailable", sources });
      return;
    }
    response.status(200).json({ items, sources });
  },
);

async function loadFeed(feed: (typeof feeds)[number]): Promise<{
  name: (typeof feeds)[number]["name"];
  ok: boolean;
  items: Array<{
    id: string;
    title: string;
    summary: string;
    url: string;
    source: (typeof feeds)[number]["name"];
    publishedAt: string | null;
  }>;
}> {
  try {
    const result = await fetch(feed.url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml;q=0.9" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!result.ok) throw new Error(`RSS feed returned ${result.status}`);
    const xml = await result.text();
    const parsed: unknown = parser.parse(xml);
    const channel = asRecord(asRecord(parsed)?.rss)?.channel;
    const rawItems = asRecord(channel)?.item;
    const entries = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    const items = entries
      .map((entry) => normalizeItem(feed, entry))
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .slice(0, 30);
    return { name: feed.name, ok: true, items };
  } catch {
    return { name: feed.name, ok: false, items: [] };
  }
}

function normalizeItem(feed: (typeof feeds)[number], value: unknown) {
  const item = asRecord(value);
  if (!item) return null;
  const title = plainText(readText(item.title));
  const url = safeArticleUrl(feed.host, readText(item.link));
  if (!title || !url) return null;
  const description = plainText(readText(item.description ?? item.summary));
  const publishedRaw = readText(item.pubDate ?? item.published ?? item.date);
  const published = publishedRaw ? new Date(publishedRaw) : null;
  const publishedAt = published && !Number.isNaN(published.getTime()) ? published.toISOString() : null;

  return {
    id: url,
    title: title.slice(0, 240),
    summary: description.slice(0, 420),
    url,
    source: feed.name,
    publishedAt,
  };
}

function safeArticleUrl(host: string, value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === host || url.hostname.endsWith(`.${host}`))
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function plainText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(?:160|xA0);/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  const record = asRecord(value);
  if (!record) return "";
  const text = record["#text"];
  return typeof text === "string" || typeof text === "number" ? String(text) : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}
