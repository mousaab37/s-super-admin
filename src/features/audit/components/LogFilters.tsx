import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { damascusDayStartIso, toDamascusDateInput } from "../../../lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;
export const ALL = "all";
export const LOG_PAGE_SIZE = 50;

const PRESETS: { id: string; label: string; days: number | null }[] = [
  { id: "all", label: "الكل", days: null },
  { id: "today", label: "اليوم", days: 0 },
  { id: "7", label: "7 أيام", days: 7 },
  { id: "30", label: "30 يوماً", days: 30 },
];

export const shiftDate = (dateOnly: string, days: number) =>
  toDamascusDateInput(new Date(new Date(damascusDayStartIso(dateOnly)).getTime() + days * DAY_MS));

export const isDateOnly = (v: string | null): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

/** Converts the from/to date inputs (Damascus days) to the ISO range the log RPCs take. */
export const toIsoRange = (from: string, to: string) => ({
  from: from ? damascusDayStartIso(from) : "",
  to: to ? damascusDayStartIso(shiftDate(to, 1)) : "",
});

export const DateRangeFilter: React.FC<{
  from: string;
  to: string;
  onChange: (patch: { from?: string; to?: string }) => void;
}> = ({ from, to, onChange }) => {
  const today = toDamascusDateInput(new Date());
  const activePreset = PRESETS.find((p) => {
    if (p.days === null) return !from && !to;
    return to === today && from === shiftDate(today, -p.days);
  })?.id;

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <Button
            key={p.id}
            type="button"
            size="sm"
            variant={activePreset === p.id ? "default" : "outline"}
            onClick={() =>
              onChange(p.days === null ? { from: "", to: "" } : { from: shiftDate(today, -p.days), to: today })
            }
          >
            {p.label}
          </Button>
        ))}
      </div>
      <div className="space-y-1">
        <Label className="text-xs">من</Label>
        <Input type="date" className="w-40" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value })} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">إلى</Label>
        <Input type="date" className="w-40" value={to} min={from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
      </div>
    </>
  );
};

export const LogPager: React.FC<{
  total: number;
  page: number;
  pageSize?: number;
  isFetching: boolean;
  onPage: (page: number) => void;
}> = ({ total, page, pageSize = LOG_PAGE_SIZE, isFetching, onPage }) => {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between text-xs text-muted-foreground">
      <span>
        {total} سجل · صفحة {page + 1} من {pageCount}
      </span>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={page === 0 || isFetching} onClick={() => onPage(Math.max(0, page - 1))}>
          <ChevronRight className="h-4 w-4" />
          السابق
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pageCount || isFetching} onClick={() => onPage(page + 1)}>
          التالي
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

/** Select with a search box above it, with an "all" option. */
export const EntityPicker: React.FC<{
  label: string;
  allLabel: string;
  searchPlaceholder: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (id: string) => void;
}> = ({ label, allLabel, searchPlaceholder, value, options, onChange }) => {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? options.filter((o) => o.name.toLowerCase().includes(q)) : options;
    // keep the selected option available even when the search hides it
    const selected = options.find((o) => o.id === value);
    return selected && !list.some((o) => o.id === value) ? [selected, ...list] : list;
  }, [options, search, value]);

  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-2">
        <Input
          className="w-36"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={searchPlaceholder}
        />
        <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{allLabel}</SelectItem>
            {filtered.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};
