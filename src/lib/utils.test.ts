import { describe, expect, it } from "vitest";
import { keepStoredDate, toDamascusDateInput } from "./utils";

describe("toDamascusDateInput", () => {
  it.each([undefined, null, ""])("returns an empty string for %j", (value) => {
    expect(toDamascusDateInput(value)).toBe("");
  });

  it("switches day at Damascus midnight", () => {
    expect(toDamascusDateInput("2026-12-15T20:59:59Z")).toBe("2026-12-15");
    expect(toDamascusDateInput("2026-12-15T21:00:00Z")).toBe("2026-12-16");
  });
});

describe("keepStoredDate", () => {
  const stored = "2026-12-10T11:30:00.000Z";

  it("returns the stored timestamp while the day is untouched", () => {
    expect(keepStoredDate("2026-12-10", stored)).toBe(stored);
  });

  it("returns the new day, or null when cleared", () => {
    expect(keepStoredDate("2026-12-11", stored)).toBe("2026-12-11");
    expect(keepStoredDate("", stored)).toBeNull();
  });

  it("does not mention a date that was never set", () => {
    expect(keepStoredDate("", undefined)).toBeUndefined();
  });
});
