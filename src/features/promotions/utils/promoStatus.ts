import type { PromoDerivedStatus } from "../../../types";

export interface PromoStatusInfo {
  status: PromoDerivedStatus;
  label: string;
  badgeClass: string;
  dotColor: string;
}

export function computePromoStatus(params: {
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  usedCount?: number | null;
  totalRedemptionLimit?: number | null;
  spentAmount?: number | null;
  budgetAmount?: number | null;
}): PromoStatusInfo {
  const {
    isActive,
    startDate,
    endDate,
    usedCount = 0,
    totalRedemptionLimit,
    spentAmount = 0,
    budgetAmount,
  } = params;

  // 1. Paused by admin/vendor
  if (!isActive) {
    return {
      status: "PAUSED",
      label: "موقوف مؤقتاً",
      badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
      dotColor: "bg-amber-500",
    };
  }

  // 2. Exhausted (budget or redemptions limit reached)
  const isBudgetExhausted =
    budgetAmount !== undefined &&
    budgetAmount !== null &&
    budgetAmount > 0 &&
    (spentAmount || 0) >= budgetAmount;

  const isRedemptionsExhausted =
    totalRedemptionLimit !== undefined &&
    totalRedemptionLimit !== null &&
    totalRedemptionLimit > 0 &&
    (usedCount || 0) >= totalRedemptionLimit;

  if (isBudgetExhausted || isRedemptionsExhausted) {
    return {
      status: "EXHAUSTED",
      label: isBudgetExhausted ? "نفدت الميزانية" : "استُهلك الحد",
      badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
      dotColor: "bg-rose-500",
    };
  }

  // 3. Expired
  const now = new Date();
  if (endDate) {
    const end = new Date(endDate);
    if (!isNaN(end.getTime()) && end < now) {
      return {
        status: "EXPIRED",
        label: "منتهي الصلاحية",
        badgeClass: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20",
        dotColor: "bg-zinc-400",
      };
    }
  }

  // 4. Scheduled (future start date)
  if (startDate) {
    const start = new Date(startDate);
    if (!isNaN(start.getTime()) && start > now) {
      return {
        status: "SCHEDULED",
        label: "مجدول للمستقبل",
        badgeClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
        dotColor: "bg-sky-500",
      };
    }
  }

  // 5. Active
  return {
    status: "ACTIVE",
    label: "نشط وسارٍ",
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    dotColor: "bg-emerald-500",
  };
}

export const ARABIC_WEEKDAYS = [
  { index: 0, label: "الأحد", short: "أحد" },
  { index: 1, label: "الإثنين", short: "إثن" },
  { index: 2, label: "الثلاثاء", short: "ثلا" },
  { index: 3, label: "الأربعاء", short: "أرب" },
  { index: 4, label: "الخميس", short: "خمي" },
  { index: 5, label: "الجمعة", short: "جمع" },
  { index: 6, label: "السبت", short: "سبت" },
];

export function formatWeekdays(weekdays?: number[] | null): string {
  if (!weekdays || weekdays.length === 0 || weekdays.length === 7) {
    return "طوال الأسبوع";
  }
  return weekdays
    .map((w) => ARABIC_WEEKDAYS.find((d) => d.index === w)?.short || w)
    .join("، ");
}
