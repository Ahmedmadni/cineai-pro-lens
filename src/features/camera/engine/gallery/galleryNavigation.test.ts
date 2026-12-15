import { describe, expect, it } from "vitest";
import type { Capture } from "../../types";
import { galleryNavigation, GALLERY_THUMBNAIL_WINDOW } from "./galleryNavigation";

const captures = (count: number): Capture[] => Array.from({ length: count }, (_, index) => ({ id: String(index), type: "photo", mode: "photo", filter: "Original", createdAt: count - index, blob: new Blob(), url: "blob:test" }));

describe("gallery viewer navigation", () => {
  it("has no neighbors or thumbnails for empty or missing current captures", () => {
    expect(galleryNavigation([], "missing")).toEqual({ index: -1, total: 0, previous: null, next: null, start: 0, thumbnails: [] });
    expect(galleryNavigation(captures(5), "missing")).toMatchObject({ index: -1, total: 5, previous: null, next: null, thumbnails: [] });
  });
  it("does not wrap at the first or last capture", () => {
    const items = captures(3);
    expect(galleryNavigation(items, "0")).toMatchObject({ index: 0, total: 3, previous: null, next: items[1] });
    expect(galleryNavigation(items, "2")).toMatchObject({ index: 2, total: 3, previous: items[1], next: null });
  });
  it("keeps a single capture navigable only by its thumbnail", () => {
    const items = captures(1);
    expect(galleryNavigation(items, "0")).toMatchObject({ index: 0, total: 1, previous: null, next: null, thumbnails: items });
  });
  it("preserves caller order even if timestamps differ or are unknown", () => {
    const items = captures(4).reverse(); items[2].createdAt = NaN;
    const result = galleryNavigation(items, "2");
    expect(result.index).toBe(1); expect(result.previous?.id).toBe("3"); expect(result.next?.id).toBe("1");
    expect(result.thumbnails.map(item => item.id)).toEqual(["3", "2", "1", "0"]);
  });
  it("centers the thumbnail window around a middle capture", () => {
    const result = galleryNavigation(captures(100), "50");
    expect(result.start).toBe(40); expect(result.thumbnails).toHaveLength(GALLERY_THUMBNAIL_WINDOW);
    expect(result.thumbnails[10].id).toBe("50"); expect(result.previous?.id).toBe("49"); expect(result.next?.id).toBe("51");
  });
  it("fills the bounded window near each edge", () => {
    const items = captures(100);
    const first = galleryNavigation(items, "1"), last = galleryNavigation(items, "98");
    expect(first.start).toBe(0); expect(first.thumbnails.map(item => item.id)).toEqual(items.slice(0, 21).map(item => item.id));
    expect(last.start).toBe(79); expect(last.thumbnails.at(-1)?.id).toBe("99"); expect(last.thumbnails).toHaveLength(21);
  });
  it("bounds large galleries without mutating the source or returning all captures", () => {
    const items = captures(10_000), order = items.map(item => item.id);
    const result = galleryNavigation(items, "9999");
    expect(result.thumbnails).toHaveLength(21); expect(result.total).toBe(10_000);
    result.thumbnails.pop(); expect(items.map(item => item.id)).toEqual(order);
  });
});
