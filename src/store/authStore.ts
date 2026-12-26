import { create } from "zustand";
import { supabase } from "../lib/supabase/client";
import { env } from "../lib/env";
import { queryClient } from "../lib/queryClient";
import { clearRecovery, isRecoveryPending } from "../lib/recovery";
import type { AdminUser } from "../types";

export interface LoginResult {
  success: boolean;
  error?: string;
  statusCode?: number;
}

export interface AuthState {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoadingSession: boolean;
  lastAuthError: string | null;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  setUser: (user: AdminUser | null) => void;
  checkSession: () => Promise<void>;
  resendConfirmationEmail: (email: string) => Promise<{ success: boolean; message: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; message: string }>;
}

interface MyPermissions {
  role: AdminUser["role"];
  is_staff: boolean;
  is_super_admin: boolean;
  is_active: boolean;
  permissions: string[];
}

type StaffLookup =
  | { ok: true; user: AdminUser }
  | { ok: false; reason: "not_staff" | "inactive" | "lookup_failed" };

const NOT_STAFF_ERROR = "غير مصرح لك بالدخول، لوحة الإدارة مخصصة لموظفي الإدارة فقط.";
const INACTIVE_ERROR = "تم إيقاف حسابك، تواصل مع المشرف العام.";
const LOOKUP_FAILED_ERROR = "تعذر التحقق من صلاحياتك بسبب مشكلة في الاتصال. حدّث الصفحة أو أعد تسجيل الدخول.";

/** Reads profile + server-side permissions and decides whether this auth user may enter the panel. */
async function lookupStaff(authUser: {
  id: string;
  email?: string | null;
  last_sign_in_at?: string | null;
}, fallbackEmail: string): Promise<StaffLookup> {
  const { data: perms, error: permsError } = await supabase.rpc("my_permissions");
  const my = perms as MyPermissions | null;
  // my_permissions always returns an object, so an error or null is a failed lookup, not a "not staff" answer.
  if (permsError || !my) return { ok: false, reason: "lookup_failed" };
  if (!my.is_staff) return { ok: false, reason: "not_staff" };
  if (!my.is_active) return { ok: false, reason: "inactive" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username, phone, avatar_url")
    .eq("id", authUser.id)
    .single();

  return {
    ok: true,
    user: {
      id: authUser.id,
      username: profile?.username || authUser.email?.split("@")[0] || "admin",
      email: authUser.email || fallbackEmail,
      fullName: profile?.full_name || "موظف الإدارة",
      role: my.role,
      permissions: my.permissions ?? [],
      avatarUrl: profile?.avatar_url,
      lastLoginAt: authUser.last_sign_in_at || new Date().toISOString(),
      phone: profile?.phone || "",
    },
  };
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoadingSession: true,
  lastAuthError: null,

  login: async (email: string, password: string) => {
    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      const err = "يرجى إدخال البريد الإلكتروني وكلمة المرور";
      set({ lastAuthError: err });
      return { success: false, error: err };
    }

    try {
      // An abandoned recovery session is dropped first; SIGNED_OUT clears its mark.
      if (isRecoveryPending()) await supabase.auth.signOut({ scope: "local" });

      // 1. Authenticate with Supabase Auth (pure direct authentication)
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        console.error("[Supabase Auth] Sign-in failed:", error.message);
        let userFacingError = "بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.";
        if (error.message.includes("Email not confirmed")) {
          userFacingError = "البريد الإلكتروني بحاجة لتأكيد قبل تسجيل الدخول.";
        } else if (error.message.includes("rate limit")) {
          userFacingError = "تم تجاوز حد محاولات الدخول. يرجى الانتظار قليلاً والمحاولة مجدداً.";
        }

        set({
          user: null,
          token: null,
          isAuthenticated: false,
          lastAuthError: userFacingError,
        });

        return {
          success: false,
          error: userFacingError,
          statusCode: error.status,
        };
      }

      if (!data?.user || !data?.session) {
        const err = "لم يتم استلام جلسة صالحة من الخادم";
        set({ lastAuthError: err });
        return { success: false, error: err };
      }

      // 2. Verify staff status and permissions on the server
      const lookup = await lookupStaff(data.user, cleanEmail);
      if (!lookup.ok) {
        if (lookup.reason === "lookup_failed") {
          set({ lastAuthError: LOOKUP_FAILED_ERROR });
          return { success: false, error: LOOKUP_FAILED_ERROR };
        }
        await supabase.auth.signOut();
        const err = lookup.reason === "inactive" ? INACTIVE_ERROR : NOT_STAFF_ERROR;
        set({ user: null, token: null, isAuthenticated: false, lastAuthError: err });
        return { success: false, error: err };
      }
      const adminUser = lookup.user;

      set({
        user: adminUser,
        token: data.session.access_token,
        isAuthenticated: true,
        isLoadingSession: false,
        lastAuthError: null,
      });

      return { success: true };
    } catch (err: any) {
      console.error("[Supabase Auth] Exception during login:", err);
      const msg = err?.message || "حدث خطأ غير متوقع أثناء الاتصال بخادم المصادقة";
      set({ lastAuthError: msg });
      return { success: false, error: msg };
    }
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("[Supabase Auth] Error during signOut:", err);
    }
    queryClient.clear();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoadingSession: false,
      lastAuthError: null,
    });
  },

  setUser: (user) => {
    set({ user, isAuthenticated: !!user });
  },

  checkSession: async () => {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data?.session?.user) {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoadingSession: false,
        });
        return;
      }

      if (isRecoveryPending()) {
        set({ user: null, token: null, isAuthenticated: false, isLoadingSession: false });
        return;
      }

      const user = data.session.user;

      // supabase-js re-emits SIGNED_IN on tab focus: re-verify the same user without unmounting the page.
      const isRecheck = get().user?.id === user.id;
      if (!isRecheck) set({ isLoadingSession: true });

      const lookup = await lookupStaff(user, "");
      // The page stays usable during a re-check, so the user may have logged out meanwhile.
      if (isRecheck && get().user?.id !== user.id) return;
      if (!lookup.ok) {
        const lookupFailed = lookup.reason === "lookup_failed";
        // Unconfirmed either way: keep an already verified user, let nobody new in, and keep the session for a retry.
        if (lookupFailed && get().user?.id === user.id) {
          set({ isLoadingSession: false });
          return;
        }
        if (!lookupFailed) await supabase.auth.signOut();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoadingSession: false,
          lastAuthError: lookupFailed ? LOOKUP_FAILED_ERROR : lookup.reason === "inactive" ? INACTIVE_ERROR : null,
        });
        return;
      }
      const adminUser = lookup.user;

      set({
        user: adminUser,
        token: data.session.access_token,
        isAuthenticated: true,
        isLoadingSession: false,
        lastAuthError: null,
      });
    } catch (err: any) {
      console.error("[Supabase Auth] checkSession error:", err);
      set({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoadingSession: false,
        lastAuthError: err?.message || "فشل التحقق من الجلسة",
      });
    }
  },

  resendConfirmationEmail: async (email: string) => {
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
      });
      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, message: "تم إرسال رابط تأكيد البريد الإلكتروني بنجاح." };
    } catch (err: any) {
      return { success: false, message: err?.message || "فشل إرسال رابط التأكيد" };
    }
  },

  resetPassword: async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, message: "تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني." };
    } catch (err: any) {
      return { success: false, message: err?.message || "فشل طلب إعادة تعيين كلمة المرور" };
    }
  },
}));

// Set up Supabase auth listener to handle auth changes across browser tabs and token refreshes
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      clearRecovery();
      queryClient.clear();
      useAuthStore.setState({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoadingSession: false,
      });
    } else if (event === "TOKEN_REFRESHED" && session) {
      useAuthStore.setState({
        token: session.access_token,
      });
    } else if ((event === "SIGNED_IN" || event === "PASSWORD_RECOVERY") && session?.user) {
      useAuthStore.getState().checkSession();
    }
  });
}
