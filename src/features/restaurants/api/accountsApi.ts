import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";

const ERROR_MESSAGES: Record<string, string> = {
  USERNAME_TAKEN: "اسم المستخدم مستخدم مسبقاً",
  WEAK_PASSWORD: "كلمة المرور 8 أحرف على الأقل",
  INVALID_USERNAME: "اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)",
  FORBIDDEN: "إنشاء الحسابات للمشرف العام فقط",
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  CREATE_FAILED: "تعذّر إنشاء الحساب",
};

const DEFAULT_ERROR = "تعذّر إنشاء الحساب";

export async function createVendorAccount(params: {
  username: string;
  password: string;
  full_name: string;
  phone: string;
}): Promise<{ user_id: string; username: string }> {
  const { data, error } = await supabase.functions.invoke("admin-create-user", {
    body: { role: "vendor", ...params },
  });

  if (error) {
    let code = "";
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = await error.context.json();
        code = String(payload?.error ?? "");
      } catch {
        code = "";
      }
    }
    throw new Error(ERROR_MESSAGES[code] || DEFAULT_ERROR);
  }

  if (!data?.ok || !data?.user_id) {
    throw new Error(DEFAULT_ERROR);
  }

  return { user_id: String(data.user_id), username: String(data.username ?? params.username) };
}

export async function createDriverAccount(params: {
  username: string;
  password: string;
  full_name: string;
  phone: string;
  vehicle_type: string;
  plate_number: string;
}): Promise<{ user_id: string; username: string }> {
  const { data, error } = await supabase.functions.invoke("admin-create-user", {
    body: { role: "driver", ...params },
  });

  if (error) {
    let code = "";
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = await error.context.json();
        code = String(payload?.error ?? "");
      } catch {
        code = "";
      }
    }
    throw new Error(ERROR_MESSAGES[code] || DEFAULT_ERROR);
  }

  if (!data?.ok || !data?.user_id) {
    throw new Error(DEFAULT_ERROR);
  }

  return { user_id: String(data.user_id), username: String(data.username ?? params.username) };
}

const RESET_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  FORBIDDEN: "إعادة تعيين كلمات السر للمشرف العام فقط",
  INVALID_INPUT: "بيانات غير صالحة",
  CANNOT_RESET_SELF: "لا يمكنك تغيير كلمة سرك من هنا",
  WEAK_PASSWORD: "كلمة المرور 8 أحرف على الأقل",
  REASON_REQUIRED: "اكتب سبباً من 5 أحرف على الأقل",
  USER_NOT_FOUND: "الحساب غير موجود",
  ROLE_NOT_ALLOWED: "لا يمكن إعادة تعيين كلمة سر هذا النوع من الحسابات",
};

const RESET_DEFAULT_ERROR = "تعذّر تغيير كلمة السر";

export async function resetAccountPassword(params: {
  user_id: string;
  password: string;
  reason: string;
}): Promise<{ user_id: string; username: string | null }> {
  const { data, error } = await supabase.functions.invoke("admin-reset-password", {
    body: params,
  });

  if (error) {
    let code = "";
    if (error instanceof FunctionsHttpError) {
      try {
        const payload = await error.context.json();
        code = String(payload?.error ?? "");
      } catch {
        code = "";
      }
    }
    throw new Error(RESET_ERROR_MESSAGES[code] || RESET_DEFAULT_ERROR);
  }

  if (!data?.ok) {
    throw new Error(RESET_DEFAULT_ERROR);
  }

  return {
    user_id: String(data.user_id ?? params.user_id),
    username: data.username ? String(data.username) : null,
  };
}
