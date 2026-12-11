import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";
import { extractSyriaLocalDigits } from "../../../components/shared/SyrianPhoneInput";

const ERROR_MESSAGES: Record<string, string> = {
  USERNAME_TAKEN: "اسم المستخدم مستخدم مسبقاً",
  WEAK_PASSWORD: "كلمة المرور 8 أحرف على الأقل",
  INVALID_USERNAME: "اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)",
  FORBIDDEN: "لا تملك صلاحية إنشاء هذا النوع من الحسابات",
  INVALID_ROLE: "الدور غير صالح",
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  CREATE_FAILED: "تعذّر إنشاء الحساب",
};

const DEFAULT_ERROR = "تعذّر إنشاء الحساب";

/** Reads the `{ error: "CODE" }` payload of a failed Edge Function call. */
export async function readFunctionErrorCode(error: unknown): Promise<string> {
  if (!(error instanceof FunctionsHttpError)) return "";
  try {
    const payload = await error.context.json();
    return String(payload?.error ?? "");
  } catch {
    return "";
  }
}

export { ERROR_MESSAGES as ACCOUNT_ERROR_MESSAGES };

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
    const code = await readFunctionErrorCode(error);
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
    const code = await readFunctionErrorCode(error);
    throw new Error(ERROR_MESSAGES[code] || DEFAULT_ERROR);
  }

  if (!data?.ok || !data?.user_id) {
    throw new Error(DEFAULT_ERROR);
  }

  return { user_id: String(data.user_id), username: String(data.username ?? params.username) };
}

const RESET_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  FORBIDDEN: "لا تملك صلاحية تغيير كلمة سر هذا الحساب",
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
    const code = await readFunctionErrorCode(error);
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

const UPDATE_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  FORBIDDEN: "لا تملك صلاحية تعديل هذا الحساب",
  INVALID_INPUT: "بيانات غير صالحة",
  CANNOT_EDIT_SELF: "لا يمكنك تعديل حسابك من هنا",
  USER_NOT_FOUND: "الحساب غير موجود",
  ROLE_NOT_ALLOWED: "لا يمكن تعديل هذا النوع من الحسابات",
  INVALID_NAME: "الاسم بين 2 و80 حرفاً",
  INVALID_PHONE: "رقم الهاتف يجب أن يكون +963 متبوعاً بـ 8 إلى 10 أرقام",
  INVALID_USERNAME: "اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)",
  USERNAME_TAKEN: "اسم المستخدم مستخدم مسبقاً",
  UPDATE_FAILED: "تعذّر حفظ التعديلات",
};

const UPDATE_DEFAULT_ERROR = "تعذّر حفظ التعديلات";

/** Send only the fields that changed (legacy phone formats would fail validation if re-sent). */
export async function updateAccount(params: {
  user_id: string;
  full_name?: string;
  phone?: string;
  username?: string;
}): Promise<void> {
  const { data, error } = await supabase.functions.invoke("admin-update-account", { body: params });

  if (error) {
    const code = await readFunctionErrorCode(error);
    throw new Error(UPDATE_ERROR_MESSAGES[code] || UPDATE_DEFAULT_ERROR);
  }
  if (!data?.ok) throw new Error(UPDATE_DEFAULT_ERROR);
}

export type AccountFields = { fullName: string; phone: string; username: string };

/** Diffs the edited fields against the originals and calls updateAccount. Returns false when nothing changed. */
export async function saveAccountChanges(
  userId: string,
  initial: AccountFields,
  next: AccountFields,
): Promise<boolean> {
  const patch: { full_name?: string; phone?: string; username?: string } = {};
  const name = next.fullName.trim();
  if (name !== initial.fullName.trim()) patch.full_name = name;
  if (extractSyriaLocalDigits(next.phone) !== extractSyriaLocalDigits(initial.phone)) {
    patch.phone = next.phone;
  }
  const username = next.username.trim().toLowerCase();
  if (username !== (initial.username ?? "")) patch.username = username;
  if (Object.keys(patch).length === 0) return false;
  await updateAccount({ user_id: userId, ...patch });
  return true;
}
