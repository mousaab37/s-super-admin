import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";

export type DbAudience = "all" | "customer" | "vendor" | "driver";

export interface SendPushResult {
  ok: boolean;
  campaign_id: string;
  target_users: number;
  target_devices: number;
  sent: number;
  failed: number;
}

export interface NotificationCampaign {
  id: string;
  audience: "all" | "customer" | "vendor" | "driver" | "users";
  user_ids: string[] | null;
  title: string;
  body: string;
  sent_by: string | null;
  status: "sending" | "done" | "failed";
  target_users: number | null;
  target_devices: number | null;
  sent_count: number | null;
  failed_count: number | null;
  error: string | null;
  created_at: string;
  finished_at: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "انتهت الجلسة، سجّل الدخول من جديد",
  FORBIDDEN: "إرسال الإشعارات للمشرف العام فقط",
  INVALID_AUDIENCE: "الجمهور غير صالح",
  INVALID_TITLE: "العنوان مطلوب (حتى 100 حرف)",
  INVALID_BODY: "النص مطلوب (حتى 500 حرف)",
  FCM_NOT_CONFIGURED: "خدمة الإشعارات غير مهيأة على الخادم",
};

const DEFAULT_ERROR = "تعذّر إرسال الإشعار";

export async function sendPushNotification(params: {
  audience: DbAudience;
  title: string;
  body: string;
}): Promise<SendPushResult> {
  const { data, error } = await supabase.functions.invoke("admin-send-notification", {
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
    throw new Error(ERROR_MESSAGES[code] || DEFAULT_ERROR);
  }

  return data as SendPushResult;
}

export async function getCampaigns(): Promise<NotificationCampaign[]> {
  const { data, error } = await supabase
    .from("admin_notification_campaigns")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data || []) as NotificationCampaign[];
}
