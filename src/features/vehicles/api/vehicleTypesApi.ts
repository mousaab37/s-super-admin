import { supabase } from "../../../lib/supabase/client";

export type VehicleType = {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
};

const mapRow = (r: any): VehicleType => ({
  id: String(r.id),
  name: String(r.name ?? ""),
  isActive: Boolean(r.is_active),
  sortOrder: Number(r.sort_order ?? 0),
});

/** يحوّل أخطاء الجدول إلى رسالة عربية */
export function vehicleTypeErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "تعذّرت العملية";
  if (error.code === "23505") return "يوجد نوع بهذا الاسم";
  if (error.code === "42501" || error.message?.includes("row-level security")) {
    return "ليست لديك صلاحية لهذه العملية.";
  }
  return "تعذّرت العملية";
}

export async function listVehicleTypes(): Promise<VehicleType[]> {
  const { data, error } = await supabase
    .from("vehicle_types")
    .select("id, name, is_active, sort_order")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapRow);
}

export async function createVehicleType(input: {
  name: string;
  sortOrder: number;
}): Promise<void> {
  const { error } = await supabase
    .from("vehicle_types")
    .insert({ name: input.name.trim(), sort_order: input.sortOrder, is_active: true });
  if (error) throw new Error(vehicleTypeErrorMessage(error));
}

export async function updateVehicleType(
  id: string,
  patch: { name?: string; sortOrder?: number; isActive?: boolean },
): Promise<void> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name.trim();
  if (patch.sortOrder !== undefined) body.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) body.is_active = patch.isActive;
  const { data, error } = await supabase
    .from("vehicle_types")
    .update(body)
    .eq("id", id)
    .select("id");
  if (error) throw new Error(vehicleTypeErrorMessage(error));
  if (!data || data.length === 0) throw new Error("ليست لديك صلاحية لهذه العملية.");
}

export async function deleteVehicleType(id: string): Promise<void> {
  const { data, error } = await supabase.from("vehicle_types").delete().eq("id", id).select("id");
  if (error) throw new Error(vehicleTypeErrorMessage(error));
  if (!data || data.length === 0) throw new Error("ليست لديك صلاحية لهذه العملية.");
}
