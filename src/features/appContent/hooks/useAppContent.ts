import { useQuery } from "@tanstack/react-query";
import { listFaqs } from "../api/faqsApi";
import { listPolicies } from "../api/policiesApi";

export const FAQS_KEY = ["faqs"] as const;
export const POLICIES_KEY = ["app-policies"] as const;

export const useFaqs = () => useQuery({ queryKey: FAQS_KEY, queryFn: listFaqs });
export const usePolicies = () => useQuery({ queryKey: POLICIES_KEY, queryFn: listPolicies });
