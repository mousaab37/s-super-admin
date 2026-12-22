import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDebouncedValue } from "../../../lib/useDebouncedValue";
import {
  DEFAULT_RANGE_SELECTION,
  isRangeComplete,
  resolveProfitRange,
  type RangePreset,
  type RangeSelection,
} from "../../finance/profitRange";

const PRESETS: RangePreset[] = ["today", "7d", "30d", "all", "custom"];

/** الفترة والترتيب والصفحة في الرابط: ?preset=&from=&to=&sort=&page= */
export function useReportParams<S extends string>(sorts: readonly S[], defaultSort: S) {
  const [params, setParams] = useSearchParams();

  const presetRaw = params.get("preset");
  const selection: RangeSelection = useMemo(
    () => ({
      preset: PRESETS.includes(presetRaw as RangePreset) ? (presetRaw as RangePreset) : DEFAULT_RANGE_SELECTION.preset,
      customFrom: params.get("from") ?? "",
      customTo: params.get("to") ?? "",
    }),
    [presetRaw, params],
  );
  const sortRaw = params.get("sort");
  const sort: S = sorts.includes(sortRaw as S) ? (sortRaw as S) : defaultSort;
  const pageRaw = Number(params.get("page"));
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 0;

  const range = useMemo(() => resolveProfitRange(selection), [selection]);
  const complete = isRangeComplete(selection);

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v === null || v === "" ? next.delete(k) : next.set(k, v)));
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setSelection = useCallback(
    (s: RangeSelection) =>
      update({
        preset: s.preset === DEFAULT_RANGE_SELECTION.preset ? null : s.preset,
        from: s.preset === "custom" ? s.customFrom : null,
        to: s.preset === "custom" ? s.customTo : null,
        page: null,
      }),
    [update],
  );
  const setSort = useCallback((s: S) => update({ sort: s === defaultSort ? null : s, page: null }), [update, defaultSort]);
  const setPage = useCallback((p: number) => update({ page: p > 0 ? String(p) : null }), [update]);

  const [searchInput, setSearchInputState] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const setSearchInput = useCallback(
    (value: string) => {
      setSearchInputState(value);
      update({ page: null });
    },
    [update],
  );

  return { search, searchInput, setSearchInput, selection, setSelection, range, complete, sort, setSort, page, setPage };
}
