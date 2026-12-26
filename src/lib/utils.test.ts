import { describe, expect, it } from "vitest";
import { toDamascusDateInput } from "./utils";

describe("toDamascusDateInput", () => {
  it.each([undefined, null, ""])("returns an empty string for %j", (value) => {
    expect(toDamascusDateInput(value)).toBe("");
  });

  it("switches day at Damascus midnight", () => {
    expect(toDamascusDateInput("2026-12-15T20:59:59Z")).toBe("2026-12-15");
    expect(toDamascusDateInput("2026-12-15T21:00:00Z")).toBe("2026-12-16");
  });
});
