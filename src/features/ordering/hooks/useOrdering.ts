import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getOrderingSettings,
  getOrderingStatus,
  listExceptions,
} from "../api/orderingApi";
import { orderingKeys } from "../queryKeys";

/** حالة المنصة من الخادم، تُعاد كل 60 ثانية */
export const useOrderingStatus = () =>
  useQuery({
    queryKey: orderingKeys.status(),
    queryFn: getOrderingStatus,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

export const useOrderingSettings = () =>
  useQuery({ queryKey: orderingKeys.settings(), queryFn: getOrderingSettings });

export const useOrderingExceptions = () =>
  useQuery({ queryKey: orderingKeys.exceptions(), queryFn: listExceptions });

/** يبطل الحالة والإعدادات والاستثناءات بعد أي حفظ */
export const useInvalidateOrdering = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: orderingKeys.all });
};
