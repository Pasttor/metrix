import type { AccountPlatform } from "@/lib/oauth/types";

/**
 * Per-video view stats for the Resumen: the typical (median) and best views
 * per short in each network, and the same video side by side in every network,
 * each cell toned against that network's typical video.
 */

export type ShortPost = {
  platform: AccountPlatform;
  title: string;
  type: string;
  publishedAt: string | null;
  durationSeconds: number | null;
  views: number | null;
};

export type NetworkVideoStats = { videos: number; typical: number | null; best: number | null };

export type CrossNetworkRow = {
  key: string;
  title: string;
  publishedAt: string | null;
  views: Partial<Record<AccountPlatform, number>>;
  total: number;
};

/** Longer than this on Facebook is not a reel; on YouTube, `video` (not `short`) is long-form. */
const MAX_SHORT_SECONDS = 120;

/** Metrix's own test posts (review demos) are left out of every stat. */
export function isTestPost(title: string): boolean {
  return /metrix/i.test(title);
}

/** A short-form video: YouTube shorts, every Instagram reel and TikTok, Facebook reels up to 2 minutes. */
export function isShortForm(post: ShortPost): boolean {
  if (post.platform === "youtube") return post.type !== "video";
  if (post.platform === "facebook") return !(post.durationSeconds !== null && post.durationSeconds > MAX_SHORT_SECONDS);
  return true;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function networkVideoStats(posts: ShortPost[], platform: AccountPlatform): NetworkVideoStats {
  const views = posts
    .filter((post) => post.platform === platform && post.views !== null && !isTestPost(post.title) && isShortForm(post))
    .map((post) => post.views as number);
  return { videos: views.length, typical: median(views), best: views.length > 0 ? Math.max(...views) : null };
}

/** The title up to its first "?" (the hook question), or its first 48 characters; hashtags dropped. */
function titleBase(title: string): { text: string; cut: boolean } {
  const clean = title.replace(/#\S+/g, "").replace(/\s+/g, " ").trim();
  const question = clean.indexOf("?");
  if (question > 0 && question < 100) return { text: clean.slice(0, question + 1), cut: false };
  return { text: clean.slice(0, 48), cut: clean.length > 48 };
}

export function titleKey(title: string): string {
  return titleBase(title)
    .text.toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Groups the same video across networks by the start of its title, ordered by total views. */
export function crossNetworkRows(posts: ShortPost[]): CrossNetworkRow[] {
  const groups = new Map<string, CrossNetworkRow>();
  for (const post of posts) {
    if (post.views === null || isTestPost(post.title)) continue;
    const key = titleKey(post.title);
    if (!key) continue;
    const base = titleBase(post.title);
    const label = `${base.text}${base.cut ? "…" : ""}`;
    const group = groups.get(key) ?? { key, title: label, publishedAt: post.publishedAt, views: {}, total: 0 };
    if (label.length < group.title.length) group.title = label;
    if (post.publishedAt && (!group.publishedAt || post.publishedAt < group.publishedAt)) group.publishedAt = post.publishedAt;
    group.views[post.platform] = (group.views[post.platform] ?? 0) + post.views;
    group.total += post.views;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

export type ViewTone = "high" | "normal" | "low";

/** At least 1.5× the network's typical video is a hit; under half of it, a miss. */
export const HIGH_FACTOR = 1.5;
export const LOW_FACTOR = 0.5;

/** How a video did in one network compared with that network's typical video. */
export function viewTone(views: number, typical: number | null): ViewTone | null {
  if (typical === null || typical <= 0) return null;
  if (views >= typical * HIGH_FACTOR) return "high";
  if (views < typical * LOW_FACTOR) return "low";
  return "normal";
}
