import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refusalsApi } from "../api/refusalsApi";
import { refusalKeys } from "../queryKeys";

export function useRefusalCustomers(enabled = true, refetchInterval?: number) {
  return useQuery({
    queryKey: refusalKeys.list(),
    queryFn: () => refusalsApi.listRefusalCustomers(),
    enabled,
    refetchInterval,
  });
}

export function useUnblockCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      refusalsApi.unblockCustomer(userId, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: refusalKeys.all }),
  });
}
