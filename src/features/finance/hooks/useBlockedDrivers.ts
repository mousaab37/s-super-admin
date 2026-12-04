import { useMemo } from "react";
import { useAuthStore } from "../../../store/authStore";
import { hasPermission } from "../../../lib/roles";
import { useDebtOverview } from "./useLedger";

/** معرّفات الكباتن الموقوفين عن التوزيع الآلي بسبب الدين (لمن يملك finance.view، من نفس استعلام المتأخرين). */
export function useBlockedDriverIds(): ReadonlySet<string> {
  const canViewFinance = useAuthStore((s) => hasPermission(s.user, "finance.view"));
  const { data } = useDebtOverview(canViewFinance);
  return useMemo(
    () =>
      new Set(
        (data ?? [])
          .filter((row) => row.account_type === "driver" && row.dispatch_blocked)
          .map((row) => row.account_id),
      ),
    [data],
  );
}
