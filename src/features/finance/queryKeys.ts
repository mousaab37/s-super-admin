import type { LedgerAccountType, LedgerStatementParams, SettlementFilter } from "./types";

export const ledgerKeys = {
  all: ["ledger"] as const,
  balances: (accountType: LedgerAccountType) => [...ledgerKeys.all, "balances", accountType] as const,
  debtOverview: () => [...ledgerKeys.all, "debt-overview"] as const,
  statement: (params: LedgerStatementParams) => [...ledgerKeys.all, "statement", params] as const,
  settlements: (filter: SettlementFilter) => [...ledgerKeys.all, "settlements", filter] as const,
};
