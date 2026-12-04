import { supabase } from "../../../lib/supabase/client";
import {
  ACCOUNT_ERROR_MESSAGES,
  readFunctionErrorCode,
} from "../../restaurants/api/accountsApi";
import type { StaffMember, StaffRole } from "../types";

const RPC_ERROR_MESSAGES: Record<string, string> = {
  FORBIDDEN: "لا تملك صلاحية إدارة الموظفين",
  CANNOT_CHANGE_SELF: "لا يمكنك تغيير حسابك أنت",
  REASON_REQUIRED: "اكتب سبباً من 5 أحرف على الأقل",
  INVALID_ROLE: "الدور غير صالح أو هو نفسه دور الموظف الحالي",
  USER_NOT_FOUND: "الموظف غير موجود",
};

function mapRpcError(error: { code?: string; message?: string }, fallback: string): string {
  const text = `${error.code ?? ""} ${error.message ?? ""}`;
  for (const [code, message] of Object.entries(RPC_ERROR_MESSAGES)) {
    if (text.includes(code)) return message;
  }
  if (error.code === "42501") return "ليست لديك صلاحية لهذه العملية.";
  return fallback;
}

export interface CreateStaffParams {
  role: StaffRole;
  username: string;
  password: string;
  full_name: string;
  phone: string;
}

export const staffApi = {
  async listStaff(): Promise<StaffMember[]> {
    const { data, error } = await supabase.rpc("admin_list_staff");
    if (error) throw new Error(mapRpcError(error, "تعذّر تحميل الموظفين"));
    return (data ?? []) as StaffMember[];
  },

  async createStaff(params: CreateStaffParams): Promise<{ user_id: string; username: string }> {
    const fallback = "تعذّر إنشاء الحساب";
    const { data, error } = await supabase.functions.invoke("admin-create-user", {
      body: params,
    });

    if (error) {
      const code = await readFunctionErrorCode(error);
      throw new Error(ACCOUNT_ERROR_MESSAGES[code] || fallback);
    }
    if (!data?.ok || !data?.user_id) throw new Error(fallback);

    return { user_id: String(data.user_id), username: String(data.username ?? params.username) };
  },

  async setStaffRole(userId: string, role: StaffRole, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_set_user_role", {
      p_user_id: userId,
      p_role: role,
      p_reason: reason.trim(),
    });
    if (error) throw new Error(mapRpcError(error, "تعذّر تغيير الدور"));
  },

  async setStaffActive(userId: string, isActive: boolean, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_set_user_active", {
      p_user_id: userId,
      p_is_active: isActive,
      p_reason: reason.trim(),
    });
    if (error) throw new Error(mapRpcError(error, "تعذّر تغيير حالة الحساب"));
  },
};
