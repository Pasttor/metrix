import { describe, expect, it } from "vitest";
import { crossNetworkRows, generalTotals, median, networkVideoStats, retentionLists, titleKey, viewTone, type ShortPost } from "./cross-network";

const post = (overrides: Partial<ShortPost>): ShortPost => ({
  platform: "youtube",
  title: "Video",
  type: "short",
  publishedAt: "2026-11-10T07:00:00Z",
  durationSeconds: 50,
  views: 100,
  ...overrides,
});

describe("networkVideoStats", () => {
  it("takes the median and the best of short-form videos", () => {
    const posts = [
      post({ views: 1220 }),
      post({ views: 1387 }),
      post({ views: 1100 }),
      post({ type: "video", views: 9000 }), // long-form: out
      post({ title: "Demo Metrix para la revisión", views: 5000 }), // test: out
      post({ views: null }),
    ];
    expect(networkVideoStats(posts, "youtube")).toEqual({ videos: 3, typical: 1220, best: 1387 });
  });

  it("leaves Facebook videos over 2 minutes out", () => {
    const posts = [post({ platform: "facebook", views: 300, durationSeconds: 60 }), post({ platform: "facebook", views: 9000, durationSeconds: 600 })];
    expect(networkVideoStats(posts, "facebook")).toEqual({ videos: 1, typical: 300, best: 300 });
  });

  it("has nothing for a network without videos", () => {
    expect(networkVideoStats([], "tiktok")).toEqual({ videos: 0, typical: null, best: null });
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
});

describe("crossNetworkRows", () => {
  it("joins the same video across networks by its hook question", () => {
    const rows = crossNetworkRows([
      post({ platform: "youtube", title: "¿Por qué GTA 6 tardó 13 años en salir? #gta6", views: 1227 }),
      post({ platform: "instagram", title: "¿Por qué GTA 6 tardó 13 años en salir? Rockstar empezó en 2013…", views: 1957 }),
      post({ platform: "facebook", title: "¿POR QUÉ GTA 6 tardó 13 años en salir?", views: 16684, publishedAt: "2026-11-09T07:00:00Z" }),
      post({ platform: "youtube", title: "Kodak tuvo el futuro en 1975 y aun así quebró", views: 587 }),
      post({ platform: "instagram", title: "Prueba Metrix", views: 50 }),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      title: "¿Por qué GTA 6 tardó 13 años en salir?",
      views: { youtube: 1227, instagram: 1957, facebook: 16684 },
      total: 19868,
      publishedAt: "2026-11-09T07:00:00Z",
    });
    expect(rows[1]).toMatchObject({ views: { youtube: 587 }, total: 587 });
  });

  it("normalizes accents and case in the key", () => {
    expect(titleKey("¿Por qué Blockbuster?")).toBe(titleKey("¿por que BLOCKBUSTER? extra"));
  });
});

describe("viewTone", () => {
  it("compares a video with its network's typical one", () => {
    expect(viewTone(16684, 347)).toBe("high");
    expect(viewTone(1387, 1220)).toBe("normal");
    expect(viewTone(371, 1220)).toBe("low");
    expect(viewTone(100, null)).toBeNull();
  });
});

describe("retentionLists", () => {
  it("ranks YouTube shorts by % watched and Instagram reels by skip rate", () => {
    const base = { type: "short", views: 500, href: null };
    const lists = retentionLists([
      { ...base, id: "a", platform: "youtube", title: "Pizza", value: 90.7 },
      { ...base, id: "b", platform: "youtube", title: "Apple", value: 49.7 },
      { ...base, id: "c", platform: "youtube", title: "Largo", type: "video", value: 30 },
      { ...base, id: "d", platform: "youtube", title: "Demo Metrix", value: 99 },
      { ...base, id: "e", platform: "instagram", title: "Domino's", type: "reel", value: 29.8 },
      { ...base, id: "f", platform: "instagram", title: "Facebook", type: "reel", value: 53.8 },
      { ...base, id: "g", platform: "instagram", title: "Pocas vistas", type: "reel", views: 40, value: 5 },
      { ...base, id: "h", platform: "instagram", title: "Sin dato", type: "reel", value: 0 },
      { ...base, id: "i", platform: "instagram", title: "Nulo", type: "reel", value: null },
    ]);
    expect(lists.youtube.map((item) => item.id)).toEqual(["a", "b"]);
    expect(lists.instagram.map((item) => item.id)).toEqual(["e", "f"]);
  });
});

describe("generalTotals", () => {
  it("adds followers of every network and views of the ones that report them", () => {
    expect(
      generalTotals([
        { label: "YouTube", connected: true, followers: 3, followersChange: 1, views: 40000 },
        { label: "Instagram", connected: true, followers: 30, followersChange: null, views: 30000 },
        { label: "Facebook", connected: true, followers: 5, followersChange: 2, views: 22490 },
        { label: "TikTok", connected: true, followers: 0, followersChange: null, views: null },
        { label: "Otra", connected: false },
      ]),
    ).toEqual({ networks: 4, followers: 38, followersChange: 3, views: 92490, viewNetworks: ["YouTube", "Instagram", "Facebook"] });
    expect(generalTotals([])).toEqual({ networks: 0, followers: null, followersChange: null, views: null, viewNetworks: [] });
  });
});
