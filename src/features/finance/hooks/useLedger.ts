import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPlatformSettings } from "../../settings/api/platformSettingsApi";
import { ledgerApi } from "../api/ledgerApi";
import { ledgerKeys } from "../queryKeys";
import type { LedgerAccountType, LedgerStatementParams, SettlementFilter } from "../types";

/** أرصدة كل المطاعم أو كل الكباتن من دفتر السيرفر. */
export function useLedgerBalances(accountType: LedgerAccountType) {
  return useQuery({
    queryKey: ledgerKeys.balances(accountType),
    queryFn: () => ledgerApi.getLedgerBalances(accountType),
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

/** وحدة التقريب من إعدادات المنصة، للتحقق في النموذج فقط (الخادم هو المرجع). 0 إن تعذّر جلبها. */
export function useRoundingUnit() {
  return useQuery({
    queryKey: ["platform-settings", "rounding-unit"],
    queryFn: async () => {
      const { data, error } = await getPlatformSettings();
      return !error && Number.isFinite(data.roundingUnit) && data.roundingUnit > 0
        ? data.roundingUnit
        : 0;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** كل عملية مالية تُبطل الأرصدة والكشوف والتسويات معاً ليعاد جلبها من الخادم. */
function useInvalidateLedger() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ledgerKeys.all });
}

export function useRecordSettlement() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.recordSettlement, onSuccess: invalidate });
}

export function useReviewSettlement() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.reviewSettlement, onSettled: invalidate });
}

export function useAddAdjustment() {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: ledgerApi.addAdjustment, onSuccess: invalidate });
}
