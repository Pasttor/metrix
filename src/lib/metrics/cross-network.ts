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

/** Per-video retention metrics shown on the Resumen (both are stored as percents). */
export const RETENTION_METRICS: Partial<Record<AccountPlatform, string>> = {
  youtube: "averageViewPercentage",
  instagram: "reels_skip_rate",
};

/** Instagram's skip rate is noisy on tiny reels. */
export const MIN_VIEWS_FOR_SKIP_RATE = 100;

export type RetentionPost = { id: string; platform: AccountPlatform; title: string; type: string; views: number | null; value: number | null; href: string | null };
export type RetentionItem = { id: string; title: string; value: number; href: string | null };

/**
 * YouTube: average % of the short watched, best first (more is better).
 * Instagram: % who swiped away in the first 3 seconds, best first (less is
 * better), only reels with enough views. Metrix test posts are left out.
 */
export function retentionLists(posts: RetentionPost[]): { youtube: RetentionItem[]; instagram: RetentionItem[] } {
  const item = (post: RetentionPost): RetentionItem => ({ id: post.id, title: post.title, value: post.value as number, href: post.href });
  const usable = posts.filter((post) => post.value !== null && !isTestPost(post.title));
  return {
    youtube: usable
      .filter((post) => post.platform === "youtube" && post.type === "short")
      .map(item)
      .sort((a, b) => b.value - a.value),
    instagram: usable
      .filter((post) => post.platform === "instagram" && (post.value as number) > 0 && (post.views ?? 0) >= MIN_VIEWS_FOR_SKIP_RATE)
      .map(item)
      .sort((a, b) => a.value - b.value),
  };
}

export type GeneralNetwork = { label: string; connected: boolean; followers?: number | null; followersChange?: number | null; views?: number | null };

export type GeneralTotals = {
  /** Connected networks. */
  networks: number;
  followers: number | null;
  /** Sum of each network's follower change in the period (only networks that report one). */
  followersChange: number | null;
  views: number | null;
  /** The networks whose views are counted (TikTok gives no account views). */
  viewNetworks: string[];
};

/** Totals for the Resumen's general card. */
export function generalTotals(networks: GeneralNetwork[]): GeneralTotals {
  const connected = networks.filter((network) => network.connected);
  const sum = (values: (number | null | undefined)[]) => {
    const present = values.filter((value): value is number => typeof value === "number");
    return present.length > 0 ? present.reduce((total, value) => total + value, 0) : null;
  };
  const withViews = connected.filter((network) => typeof network.views === "number");
  return {
    networks: connected.length,
    followers: sum(connected.map((network) => network.followers)),
    followersChange: sum(connected.map((network) => network.followersChange)),
    views: sum(withViews.map((network) => network.views)),
    viewNetworks: withViews.map((network) => network.label),
  };
}
