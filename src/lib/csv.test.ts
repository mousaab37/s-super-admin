import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

const cell = (v: string | number) => toCsv(["h"], [[v]]).slice('\uFEFF"h"\r\n'.length);

describe("toCsv", () => {
  it("starts with a BOM and separates lines with CRLF", () => {
    expect(toCsv(["a", "b"], [[1, 2]])).toBe('\uFEFF"a","b"\r\n"1","2"');
  });

  it("keeps commas, #, quotes and newlines inside one cell", () => {
    expect(cell("a,b #1")).toBe('"a,b #1"');
    expect(cell('say "hi"')).toBe('"say ""hi"""');
    expect(cell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralises formulas", () => {
    for (const v of ["=1+1", "+1+1", "-1+1", "@SUM(A1)", "\t=1", "\r=1"]) {
      expect(cell(v)).toBe(`"'${v}"`);
    }
  });

  it("leaves phone numbers and numeric values alone", () => {
    expect(cell("+963912345678")).toBe('"+963912345678"');
    expect(cell(-500)).toBe('"-500"');
  });
});
