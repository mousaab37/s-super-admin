import { supabase } from "../../../lib/supabase/client";

export type PolicyApp = "customer" | "restaurant" | "driver";

export type AppPolicy = {
  app: PolicyApp;
  title: string;
  content: string;
  updatedAt: string | null;
  updatedByName: string | null;
};

const NO_PERMISSION = "ليست لديك صلاحية لهذه العملية.";

const mapRow = (r: any): AppPolicy => ({
  app: r.app as PolicyApp,
  title: String(r.title ?? ""),
  content: String(r.content ?? ""),
  updatedAt: r.updated_at ? String(r.updated_at) : null,
  updatedByName: r.updater?.full_name ? String(r.updater.full_name) : null,
});

export async function listPolicies(): Promise<AppPolicy[]> {
  // Try with the updater's name first; fall back to the plain row if the relation is not exposed.
  const withName = await supabase
    .from("app_policies")
    .select("*, updater:profiles!app_policies_updated_by_fkey(full_name)");
  if (!withName.error) return (withName.data ?? []).map(mapRow);
  const plain = await supabase.from("app_policies").select("*");
  if (plain.error) throw plain.error;
  return (plain.data ?? []).map(mapRow);
}

export async function updatePolicy(
  app: PolicyApp,
  input: { title: string; content: string },
): Promise<void> {
  const { data, error } = await supabase
    .from("app_policies")
    .update({ title: input.title.trim(), content: input.content })
    .eq("app", app)
    .select("app");
  if (error) {
    if (error.code === "42501" || error.message?.includes("row-level security")) {
      throw new Error(NO_PERMISSION);
    }
    throw new Error("تعذّر حفظ السياسة");
  }
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}
