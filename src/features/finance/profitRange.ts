import { dateInputToIso, toDamascusDateInput } from "../../lib/utils";
import type { ProfitRange } from "./types";

export type RangePreset = "today" | "7d" | "30d" | "all" | "custom";

export interface RangeSelection {
  preset: RangePreset;
  /** YYYY-MM-DD بتوقيت دمشق، للفترة المخصّصة فقط. */
  customFrom: string;
  customTo: string;
}

export const DEFAULT_RANGE_SELECTION: RangeSelection = { preset: "30d", customFrom: "", customTo: "" };

export const RANGE_PRESET_LABELS_AR: Record<RangePreset, string> = {
  today: "اليوم",
  "7d": "آخر 7 أيام",
  "30d": "آخر 30 يوماً",
  all: "كل الوقت",
  custom: "مخصّص",
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** يزيح تاريخاً (YYYY-MM-DD) بعدد أيام ويعيده بتقويم دمشق. */
function shiftDamascusDay(day: string, days: number): string {
  return toDamascusDateInput(new Date(new Date(`${day}T12:00:00+03:00`).getTime() + days * DAY_MS));
}

/** يحوّل اختيار الفترة إلى حدود ISO لاستدعاء السيرفر (أيام دمشق كاملة). */
export function resolveProfitRange(selection: RangeSelection): ProfitRange {
  const today = toDamascusDateInput(new Date());
  switch (selection.preset) {
    case "today":
      return { from: dateInputToIso(today, "start"), to: dateInputToIso(today, "end") };
    case "7d":
      return { from: dateInputToIso(shiftDamascusDay(today, -6), "start"), to: dateInputToIso(today, "end") };
    case "30d":
      return { from: dateInputToIso(shiftDamascusDay(today, -29), "start"), to: dateInputToIso(today, "end") };
    case "custom":
      return {
        from: selection.customFrom ? dateInputToIso(selection.customFrom, "start") : undefined,
        to: selection.customTo ? dateInputToIso(selection.customTo, "end") : undefined,
      };
    case "all":
      return {};
  }
}

/** «مخصّص» يحتاج التاريخين معاً؛ غيره جاهز دائماً. */
export function isRangeComplete(selection: RangeSelection): boolean {
  return selection.preset !== "custom" || (Boolean(selection.customFrom) && Boolean(selection.customTo));
}
