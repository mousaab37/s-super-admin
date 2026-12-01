import type { LedgerAccountType, LedgerStatementParams } from "./types";

export const ledgerKeys = {
  all: ["ledger"] as const,
  balances: (accountType: LedgerAccountType) => [...ledgerKeys.all, "balances", accountType] as const,
  statement: (params: LedgerStatementParams) => [...ledgerKeys.all, "statement", params] as const,
};
