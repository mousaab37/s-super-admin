import React from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../../../components/shared/EmptyState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { APP_LOCALE, formatCurrencyExact, formatNumber } from "../../../lib/utils";
import type { PlatformProfitDailyPoint } from "../types";

interface DailyProfitChartProps {
  daily: PlatformProfitDailyPoint[];
}

interface ChartPoint extends PlatformProfitDailyPoint {
  label: string;
}

const dayLabel = (day: string): string =>
  new Date(`${day}T12:00:00+03:00`).toLocaleDateString(APP_LOCALE, {
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Damascus",
  });

export const DailyProfitChart: React.FC<DailyProfitChartProps> = ({ daily }) => {
  const data: ChartPoint[] = daily.map((point) => ({ ...point, label: dayLabel(point.day) }));

  return (
    <Card className="border bg-card">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle className="text-sm font-semibold">الربح اليومي</CardTitle>
        <CardDescription className="text-xs">
          الأعمدة صافي الربح، والخطان العمولات والتكاليف، بتوقيت دمشق
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4">
        {data.length === 0 ? (
          <EmptyState title="لا حركة في هذه الفترة" description="لم يُسجَّل أي ربح أو تكلفة ضمن الفترة المختارة." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted/50" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-xs fill-muted-foreground"
                />
                <YAxis tickFormatter={formatNumber} tickLine={false} axisLine={false} tickMargin={8} className="text-xs fill-muted-foreground" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const p = payload[0].payload as ChartPoint;
                    return (
                      <div className="space-y-1 rounded-lg border bg-background p-2.5 text-xs">
                        <p className="font-semibold text-foreground">{p.label}</p>
                        <div className="flex items-center justify-between gap-3 text-info">
                          <span>صافي الربح:</span>
                          <span className="font-bold tabular-nums">{formatCurrencyExact(p.net_profit)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-success-strong">
                          <span>العمولات:</span>
                          <span className="font-bold tabular-nums">{formatCurrencyExact(p.commissions)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-3 text-warning-strong">
                          <span>التكاليف:</span>
                          <span className="font-bold tabular-nums">{formatCurrencyExact(p.costs)}</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="net_profit" fill="var(--color-info)" radius={[4, 4, 0, 0]} name="صافي الربح" />
                <Line
                  type="monotone"
                  dataKey="commissions"
                  stroke="var(--color-success)"
                  strokeWidth={2}
                  dot={false}
                  name="العمولات"
                />
                <Line
                  type="monotone"
                  dataKey="costs"
                  stroke="var(--color-warning)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  name="التكاليف"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
