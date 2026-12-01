import { useQuery } from "@tanstack/react-query";
import { ledgerApi } from "../api/ledgerApi";
import { ledgerKeys } from "../queryKeys";
import type { LedgerAccountType, LedgerStatementParams } from "../types";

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
