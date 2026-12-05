import { supabase } from "../../../lib/supabase/client";

export type WelcomeActionType = "close" | "restaurant" | "category" | "coupon" | "platform_offer";
export type WelcomeShowMode = "once" | "daily" | "every_open";

export type WelcomeScreen = {
  id: string;
  title: string;
  imageUrl: string;
  buttonText: string | null;
  actionType: WelcomeActionType;
  restaurantId: string | null;
  categoryId: string | null;
  couponId: string | null;
  platformOfferId: string | null;
  showMode: WelcomeShowMode;
  priority: number;
  isActive: boolean;
  startAt: string | null;
  endAt: string | null;
  createdAt: string;
};

export type WelcomeScreenInput = {
  title: string;
  imageUrl: string;
  buttonText: string | null;
  actionType: WelcomeActionType;
  /** معرّف الوجهة المختارة (يُتجاهل عند action = close) */
  targetId: string | null;
  showMode: WelcomeShowMode;
  priority: number;
  isActive: boolean;
  startAt: string | null;
  endAt: string | null;
};

const NO_PERMISSION = "ليست لديك صلاحية لهذه العملية.";

const mapRow = (r: any): WelcomeScreen => ({
  id: String(r.id),
  title: String(r.title ?? ""),
  imageUrl: String(r.image_url ?? ""),
  buttonText: r.button_text ?? null,
  actionType: (r.action_type ?? "close") as WelcomeActionType,
  restaurantId: r.restaurant_id ? String(r.restaurant_id) : null,
  categoryId: r.category_id ? String(r.category_id) : null,
  couponId: r.coupon_id ? String(r.coupon_id) : null,
  platformOfferId: r.platform_offer_id ? String(r.platform_offer_id) : null,
  showMode: (r.show_mode ?? "once") as WelcomeShowMode,
  priority: Number(r.priority ?? 0),
  isActive: Boolean(r.is_active),
  startAt: r.start_at ?? null,
  endAt: r.end_at ?? null,
  createdAt: String(r.created_at ?? ""),
});

export function welcomeScreenErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "تعذّرت العملية";
  if (error.code === "23514") return "تحقق من الوجهة والتواريخ (النهاية بعد البداية)";
  if (error.code === "42501" || error.message?.includes("row-level security")) return NO_PERMISSION;
  return "تعذّرت العملية";
}

function toRow(input: WelcomeScreenInput): Record<string, unknown> {
  const t = input.actionType;
  const id = input.targetId;
  return {
    title: input.title.trim(),
    image_url: input.imageUrl,
    button_text: input.buttonText ? input.buttonText.trim() : null,
    action_type: t,
    restaurant_id: t === "restaurant" ? id : null,
    category_id: t === "category" ? id : null,
    coupon_id: t === "coupon" ? id : null,
    platform_offer_id: t === "platform_offer" ? id : null,
    show_mode: input.showMode,
    priority: input.priority,
    is_active: input.isActive,
    start_at: input.startAt,
    end_at: input.endAt,
  };
}

export async function listWelcomeScreens(): Promise<WelcomeScreen[]> {
  const { data, error } = await supabase
    .from("welcome_screens")
    .select("*")
    .order("priority", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapRow);
}

export async function createWelcomeScreen(input: WelcomeScreenInput): Promise<void> {
  const { error } = await supabase.from("welcome_screens").insert(toRow(input));
  if (error) throw new Error(welcomeScreenErrorMessage(error));
}

export async function updateWelcomeScreen(id: string, input: WelcomeScreenInput): Promise<void> {
  const { data, error } = await supabase
    .from("welcome_screens")
    .update(toRow(input))
    .eq("id", id)
    .select("id");
  if (error) throw new Error(welcomeScreenErrorMessage(error));
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}

export async function setWelcomeScreenActive(id: string, isActive: boolean): Promise<void> {
  const { data, error } = await supabase
    .from("welcome_screens")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(welcomeScreenErrorMessage(error));
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}

export async function deleteWelcomeScreen(id: string): Promise<void> {
  const { data, error } = await supabase.from("welcome_screens").delete().eq("id", id).select("id");
  if (error) throw new Error(welcomeScreenErrorMessage(error));
  if (!data || data.length === 0) throw new Error(NO_PERMISSION);
}
