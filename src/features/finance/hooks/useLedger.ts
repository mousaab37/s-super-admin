import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPlatformSettings } from "../../settings/api/platformSettingsApi";
import { ledgerApi } from "../api/ledgerApi";
import { ledgerKeys } from "../queryKeys";
import type { LedgerAccountType, LedgerStatementParams, ProfitRange, SettlementFilter } from "../types";

/** أرصدة كل المطاعم أو كل الكباتن من دفتر السيرفر. */
export function useLedgerBalances(accountType: LedgerAccountType) {
  return useQuery({
    queryKey: ledgerKeys.balances(accountType),
    queryFn: () => ledgerApi.getLedgerBalances(accountType),
  });
}

/** الأطراف التي بلغت نسبة التحذير من سقف الدين أو تجاوزته (المتجاوزون أولاً). */
export function useDebtOverview(enabled = true) {
  return useQuery({
    queryKey: ledgerKeys.debtOverview(),
    queryFn: () => ledgerApi.getDebtOverview(),
    enabled,
  });
}

/** كشف حساب طرف واحد (يُفعَّل فقط عند فتح الكشف). */
export function useLedgerStatement(params: LedgerStatementParams, enabled: boolean) {
  return useQuery({
    queryKey: ledgerKeys.statement(params),
    queryFn: () => ledgerApi.getLedgerStatement(params),
    enabled,
  });
}

/** قائمة التسويات، والمعلّقة أولاً. */
export function useSettlements(filter: SettlementFilter = {}, enabled = true, refetchInterval?: number) {
  return useQuery({
    queryKey: ledgerKeys.settlements(filter),
    queryFn: () => ledgerApi.listSettlements(filter),
    enabled,
    refetchInterval,
  });
}

/** بلاغات رفض الزبون بانتظار الموافقة على تعويض الكابتن. */
export function usePendingRefusals(enabled = true, refetchInterval?: number) {
  return useQuery({
    queryKey: ledgerKeys.pendingRefusals(),
    queryFn: () => ledgerApi.listPendingRefusals(),
    enabled,
    refetchInterval,
  });
}

/** ربح المنصة للفترة من دفتر السيرفر (المفتاح يتضمن الفترة فيُعاد الجلب عند تغييرها). */
export function usePlatformProfit(range: ProfitRange, enabled = true) {
  return useQuery({
    queryKey: ledgerKeys.platformProfit(range),
    queryFn: () => ledgerApi.getPlatformProfit(range),
    enabled,
  });
}

/** تكلفة كل حملة (كوبون أو عرض) للفترة. */
export function useCampaignCosts(range: ProfitRange) {
  return useQuery({
    queryKey: ledgerKeys.campaignCosts(range),
    queryFn: () => ledgerApi.getCampaignCosts(range),
  });
}

/** وحدة التقريب من إعدادات المنصة، للتحقق في النموذج فقط (الخادم هو المرجع). 10 (القيمة الافتراضية) إن تعذّر جلبها، حتى لا يسقط الفحص. */
export const DEFAULT_ROUNDING_UNIT = 10;
export function useRoundingUnit() {
  return useQuery({
    queryKey: ["platform-settings", "rounding-unit"],
    queryFn: async () => {
      const { data, error } = await getPlatformSettings();
      return !error && Number.isFinite(data.roundingUnit) && data.roundingUnit > 0
        ? data.roundingUnit
        : DEFAULT_ROUNDING_UNIT;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** كل عملية مالية تُبطل الأرصدة والكشوف والتسويات معاً ليعاد جلبها من الخادم. */
function useInvalidateLedger() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
}

// الدفع والقيد لا ينتظران إعادة الجلب (void): الصف قد ينتقل إلى تاب آخر فتُزال النافذة قبل ظهور رسالة النجاح.
export function useRecordSettlement() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.recordSettlement, onSuccess: () => void invalidate() });
}

export function useReviewSettlement() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.reviewSettlement, onSettled: invalidate });
}

export function useReviewRefusal() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.reviewRefusal, onSettled: invalidate });
}

export function useAddAdjustment() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.addAdjustment, onSuccess: () => void invalidate() });
}
