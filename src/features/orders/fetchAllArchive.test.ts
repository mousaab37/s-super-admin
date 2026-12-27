import { describe, expect, it, vi } from "vitest";
import { fetchAllArchive } from "./fetchAllArchive";

const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: String(from + i) }));
const pages = (...list: [number, number, number][]) =>
  vi.fn(async (page: number) => {
    const [from, n, totalCount] = list[page - 1];
    return { data: rows(from, n), totalCount };
  });

describe("fetchAllArchive", () => {
  it("fetches every page up to totalCount", async () => {
    const fetchPage = pages([0, 100, 150], [100, 50, 150]);
    expect(await fetchAllArchive(fetchPage)).toHaveLength(150);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("drops the order repeated when a new one arrives mid-export", async () => {
    const result = await fetchAllArchive(pages([0, 100, 150], [99, 51, 151]));
    expect(result).toHaveLength(150);
  });

  it("fails when the result set shrinks, since rows may have been skipped", async () => {
    await expect(fetchAllArchive(pages([0, 100, 150], [101, 49, 149]))).rejects.toThrow();
  });

  it("fails instead of looping on an empty page before totalCount", async () => {
    const fetchPage = pages([0, 100, 300], [0, 0, 300]);
    await expect(fetchAllArchive(fetchPage)).rejects.toThrow();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("fails as a whole when a later page fails", async () => {
    const fetchPage = vi.fn(async (page: number) => {
      if (page > 1) throw new Error("network");
      return { data: rows(0, 100), totalCount: 200 };
    });
    await expect(fetchAllArchive(fetchPage)).rejects.toThrow("network");
  });

  it("stops and returns null once cancelled", async () => {
    const fetchPage = pages([0, 100, 300]);
    expect(await fetchAllArchive(fetchPage, () => true)).toBeNull();
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list when nothing matches", async () => {
    expect(await fetchAllArchive(pages([0, 0, 0]))).toEqual([]);
  });
});
