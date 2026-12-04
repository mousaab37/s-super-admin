import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refusalKeys } from "../../users/queryKeys";
import { customersApi } from "../api/customersApi";
import { customerKeys } from "../queryKeys";
import type { CustomersQuery } from "../types";

export function useCustomers(query: CustomersQuery) {
  return useQuery({
    queryKey: customerKeys.list(query),
    queryFn: () => customersApi.listCustomers(query),
    placeholderData: keepPreviousData,
  });
}

export function useCustomerDetail(id: string | null) {
  return useQuery({
    queryKey: customerKeys.detail(id ?? ""),
    queryFn: () => customersApi.getCustomerDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useSetCustomerBlocked() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason, block }: { id: string; reason: string; block: boolean }) =>
      block ? customersApi.blockCustomer(id, reason) : customersApi.unblockCustomer(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: refusalKeys.all });
    },
  });
}
