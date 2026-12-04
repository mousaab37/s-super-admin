import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { staffApi, type CreateStaffParams } from "../api/staffApi";
import type { StaffRole } from "../types";

export const STAFF_QUERY_KEY = ["staff"] as const;

export function useStaffList(enabled = true) {
  return useQuery({
    queryKey: STAFF_QUERY_KEY,
    queryFn: () => staffApi.listStaff(),
    enabled,
  });
}

function useInvalidateStaff() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: STAFF_QUERY_KEY });
}

export function useCreateStaff() {
  const invalidate = useInvalidateStaff();
  return useMutation({
    mutationFn: (params: CreateStaffParams) => staffApi.createStaff(params),
    onSuccess: invalidate,
  });
}

export function useSetStaffRole() {
  const invalidate = useInvalidateStaff();
  return useMutation({
    mutationFn: (vars: { userId: string; role: StaffRole; reason: string }) =>
      staffApi.setStaffRole(vars.userId, vars.role, vars.reason),
    onSuccess: invalidate,
  });
}

export function useSetStaffActive() {
  const invalidate = useInvalidateStaff();
  return useMutation({
    mutationFn: (vars: { userId: string; isActive: boolean; reason: string }) =>
      staffApi.setStaffActive(vars.userId, vars.isActive, vars.reason),
    onSuccess: invalidate,
  });
}
