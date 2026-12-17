import "server-only";
import { env } from "@/server/env";

/**
 * Stock-image search for vision boards. Uses licensed APIs only (Pexels, Unsplash, Openverse) —
 * Pinterest has no public search API and its pins are other people's copyrighted images.
 * Providers are tried in order of visual quality; Openverse needs no key, so boards
 * always get pictures. Images are hot-linked with attribution, as the providers require.
 */

export type ImageSourceName = "PEXELS" | "UNSPLASH" | "OPENVERSE";

export type FoundImage = {
  url: string;
  alt: string;
  attribution: string;
  source: ImageSourceName;
  /** Unsplash asks apps to ping this when a photo is used. */
  downloadLocation?: string;
};

type Fetch = typeof fetch;
let fetchImpl: Fetch = (...args) => fetch(...args);
/** Tests replace the network. */
export function setImageFetchForTests(f: Fetch | null) {
  fetchImpl = f ?? ((...args) => fetch(...args));
}

const TIMEOUT_MS = 8000;

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await fetchImpl(url, {
    headers: { Accept: "application/json", "User-Agent": "Lumina/1.0 (vision board)", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Image search failed: ${res.status}`);
  return res.json();
}

const https = (u: unknown): u is string => typeof u === "string" && u.startsWith("https://");

async function searchPexels(query: string, count: number, page: number): Promise<FoundImage[]> {
  const q = new URLSearchParams({ query, per_page: String(count), page: String(page), orientation: "portrait" });
  const data = await getJson(`https://api.pexels.com/v1/search?${q}`, { Authorization: env.PEXELS_API_KEY! });
  return (data.photos ?? [])
    .filter((p: { src?: { large?: string } }) => https(p.src?.large))
    .map((p: { src: { large: string }; alt?: string; photographer?: string }) => ({
      url: p.src.large,
      alt: p.alt || query,
      attribution: `Photo by ${p.photographer ?? "unknown"} on Pexels`,
      source: "PEXELS" as const,
    }));
}

async function searchUnsplash(query: string, count: number, page: number): Promise<FoundImage[]> {
  const q = new URLSearchParams({ query, per_page: String(count), page: String(page), orientation: "portrait", content_filter: "high" });
  const data = await getJson(`https://api.unsplash.com/search/photos?${q}`, { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}` });
  return (data.results ?? [])
    .filter((p: { urls?: { regular?: string } }) => https(p.urls?.regular))
    .map((p: { urls: { regular: string }; alt_description?: string; user?: { name?: string }; links?: { download_location?: string } }) => ({
      url: p.urls.regular,
      alt: p.alt_description || query,
      attribution: `Photo by ${p.user?.name ?? "unknown"} on Unsplash`,
      source: "UNSPLASH" as const,
      downloadLocation: p.links?.download_location,
    }));
}

async function searchOpenverse(query: string, count: number, page: number): Promise<FoundImage[]> {
  const q = new URLSearchParams({
    q: query,
    page_size: String(Math.min(count * 2, 20)), // over-fetch: some results are filtered out below
    page: String(page),
    license_type: "commercial",
    mature: "false",
    source: "flickr,rawpixel,stocksnap,wikimedia",
  });
  const data = await getJson(`https://api.openverse.org/v1/images/?${q}`);
  return (data.results ?? [])
    .filter((p: { url?: string; width?: number; height?: number }) => https(p.url) && (p.width ?? 1000) >= 500)
    .slice(0, count)
    .map((p: { url: string; title?: string; creator?: string; license?: string; source?: string }) => ({
      url: p.url,
      alt: p.title || query,
      attribution: `“${(p.title || "Untitled").slice(0, 60)}” by ${p.creator || "unknown"} · ${String(p.license ?? "cc").toUpperCase()} via Openverse`,
      source: "OPENVERSE" as const,
    }));
}

export function imageProviders() {
  const list: { name: ImageSourceName; search: typeof searchPexels }[] = [];
  if (env.PEXELS_API_KEY) list.push({ name: "PEXELS", search: searchPexels });
  if (env.UNSPLASH_ACCESS_KEY) list.push({ name: "UNSPLASH", search: searchUnsplash });
  list.push({ name: "OPENVERSE", search: searchOpenverse });
  return list;
}

/** Finds up to `count` images for a query, falling through providers on error or no results. */
export async function searchImages(query: string, count = 2, page = 1): Promise<FoundImage[]> {
  for (const provider of imageProviders()) {
    try {
      const found = await provider.search(query, count, page);
      if (found.length > 0) return found.slice(0, count);
    } catch (e) {
      console.warn(`[images] ${provider.name} failed for "${query}":`, (e as Error).message);
    }
  }
  return [];
}

/** Unsplash API guideline: register a "download" when a photo is placed on a board. */
export function trackUse(images: FoundImage[]) {
  for (const img of images) {
    if (img.source === "UNSPLASH" && img.downloadLocation && env.UNSPLASH_ACCESS_KEY) {
      fetchImpl(img.downloadLocation, { headers: { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}` } }).catch(() => {});
    }
  }
}
