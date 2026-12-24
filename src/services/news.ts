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

export async function fetchNews(signal: AbortSignal): Promise<NewsResponse> {
  const endpoint = import.meta.env.VITE_NEWS_API_URL?.trim();
  if (!endpoint) throw new Error("Tin RSS chưa được cấu hình. Hãy điền VITE_NEWS_API_URL sau khi triển khai Cloud Function.");

  let response: Response;
  try {
    response = await fetch(endpoint, { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Không kết nối được tới dịch vụ tin tức. Hãy thử tải lại sau.");
  }
  if (!response.ok) throw new Error(`Dịch vụ tin tức phản hồi lỗi ${response.status}.`);

  const data: unknown = await response.json();
  if (!isNewsResponse(data)) throw new Error("Dữ liệu trả về từ dịch vụ tin tức không đúng định dạng.");
  return data;
}

function isNewsResponse(value: unknown): value is NewsResponse {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<NewsResponse>;
  return Array.isArray(data.items) &&
    data.items.every((item) =>
      typeof item.id === "string" &&
      typeof item.title === "string" &&
      typeof item.summary === "string" &&
      isSafeArticleUrl(item.url) &&
      ["VnExpress", "Tuổi Trẻ", "VTV"].includes(item.source) &&
      (item.publishedAt === null || typeof item.publishedAt === "string"),
    ) &&
    Array.isArray(data.sources) &&
    data.sources.every((source) =>
      ["VnExpress", "Tuổi Trẻ", "VTV"].includes(source.name) && typeof source.ok === "boolean",
    );
}

function isSafeArticleUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
