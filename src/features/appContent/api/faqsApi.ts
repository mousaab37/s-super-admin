import { supabase } from "../../../lib/supabase/client";

export type FaqCategory = "orders" | "payment" | "coupons" | "account";

export type Faq = {
  id: string;
  question: string;
  answer: string;
  category: FaqCategory;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
};

export type FaqInput = {
  question: string;
  answer: string;
  category: FaqCategory;
  sortOrder: number;
  isActive: boolean;
};

const NO_PERMISSION = "ليست لديك صلاحية لهذه العملية.";

const mapRow = (r: any): Faq => ({
  id: String(r.id),
  question: String(r.question ?? ""),
  answer: String(r.answer ?? ""),
  category: r.category as FaqCategory,
  sortOrder: Number(r.sort_order ?? 0),
  isActive: Boolean(r.is_active),
  updatedAt: String(r.updated_at ?? r.created_at ?? ""),
});

export function faqErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "تعذّرت العملية";
  if (error.code === "23514") return "اكتب السؤال والجواب";
  if (error.code === "42501" || error.message?.includes("row-level security")) return NO_PERMISSION;
  return "تعذّرت العملية";
}

export async function listFaqs(): Promise<Faq[]> {
  const { data, error } = await supabase
    .from("faqs")
    .select("id, question, answer, category, sort_order, is_active, created_at, updated_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapRow);
}

export async function createFaq(input: FaqInput): Promise<void> {
  const { error } = await supabase.from("faqs").insert({
    question: input.question.trim(),
    answer: input.answer.trim(),
    category: input.category,
    sort_order: input.sortOrder,
    is_active: input.isActive,
  });
  if (error) throw new Error(faqErrorMessage(error));
}

export async function updateFaq(id: string, patch: Partial<FaqInput>): Promise<void> {
  const body: Record<string, unknown> = {};
  if (patch.question !== undefined) body.question = patch.question.trim();
  if (patch.answer !== undefined) body.answer = patch.answer.trim();
  if (patch.category !== undefined) body.category = patch.category;
  if (patch.sortOrder !== undefined) body.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) body.is_active = patch.isActive;
  const { data, error } = await supabase.from("faqs").update(body).eq("id", id).select("id");
  if (error) throw new Error(faqErrorMessage(error));
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}

export async function deleteFaq(id: string): Promise<void> {
  const { data, error } = await supabase.from("faqs").delete().eq("id", id).select("id");
  if (error) throw new Error(faqErrorMessage(error));
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}
