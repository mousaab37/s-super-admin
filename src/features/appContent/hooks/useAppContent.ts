import { useQuery } from "@tanstack/react-query";
import { listPolicies, type PolicyKind } from "../api/policiesApi";

export const POLICIES_KEY = ["app-policies"] as const;

export const usePolicies = (kind: PolicyKind) =>
  useQuery({ queryKey: [...POLICIES_KEY, kind], queryFn: () => listPolicies(kind) });
