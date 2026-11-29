import { create } from "zustand";
import { supabase } from "../lib/supabase/client";
import { env } from "../lib/env";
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

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoadingSession: true,
  lastAuthError: null,

  login: async (email: string, password: string) => {
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    console.log("[Supabase Auth] Attempting login for:", cleanEmail);

    if (!cleanEmail || !cleanPassword) {
      const err = "يرجى إدخال البريد الإلكتروني وكلمة المرور";
      set({ lastAuthError: err });
      return { success: false, error: err };
    }

    try {
      // 1. Authenticate with Supabase Auth (pure direct authentication)
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (error) {
        console.error("[Supabase Auth] Sign-in failed:", error.message);
        let userFacingError = "بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.";
        if (error.message.includes("Email not confirmed")) {
          userFacingError = "البريد الإلكتروني بحاجة لتأكيد في Supabase قبل تسجيل الدخول.";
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
        const err = "لم يتم استلام جلسة صالحة من خادم Supabase";
        set({ lastAuthError: err });
        return { success: false, error: err };
      }

      // 2. Verify staff role from profiles before allowing access (as required by ADMIN-ACCESS.md)
      console.log("[Supabase Auth] Verifying admin/support role for user:", data.user.id);
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, full_name, username, phone, avatar_url, is_active")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profile || !["admin", "support"].includes(profile.role)) {
        console.warn("[Supabase Auth] User rejected: not an admin or support staff:", profile?.role);
        await supabase.auth.signOut();
        const forbiddenErr = "غير مصرح لك بالدخول، لوحة الإدارة مخصصة للأدمن والدعم الفني فقط.";
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          lastAuthError: forbiddenErr,
        });
        return {
          success: false,
          error: forbiddenErr,
        };
      }

      if (profile.is_active === false) {
        console.warn("[Supabase Auth] User rejected: account is deactivated");
        await supabase.auth.signOut();
        const inactiveErr = "تم إيقاف حسابك، تواصل مع المشرف العام.";
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          lastAuthError: inactiveErr,
        });
        return {
          success: false,
          error: inactiveErr,
        };
      }

      // 3. User is an authenticated admin/support staff
      const adminUser: AdminUser = {
        id: data.user.id,
        username: profile.username || data.user.email?.split("@")[0] || "admin",
        email: data.user.email || cleanEmail,
        fullName: profile.full_name || "مدير النظام",
        role: profile.role === "support" ? "support_staff" : "super_admin",
        avatarUrl: profile.avatar_url,
        lastLoginAt: data.user.last_sign_in_at || new Date().toISOString(),
        phone: profile.phone || "",
      };

      console.log("[Supabase Auth] Login successful. Active AdminUser:", adminUser);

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
    console.log("[Supabase Auth] Logging out...");
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("[Supabase Auth] Error during signOut:", err);
    }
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
    console.log("[Supabase Auth] checkSession: Verifying active Supabase session...");
    set({ isLoadingSession: true });

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data?.session?.user) {
        console.log("[Supabase Auth] checkSession: No active session found.");
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoadingSession: false,
        });
        return;
      }

      const user = data.session.user;

      // Verify role from public.profiles
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, full_name, username, phone, avatar_url, is_active")
        .eq("id", user.id)
        .single();

      if (profileError || !profile || !["admin", "support"].includes(profile.role)) {
        console.warn("[Supabase Auth] checkSession: Active user is not admin/support, signing out.");
        await supabase.auth.signOut();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoadingSession: false,
        });
        return;
      }

      if (profile.is_active === false) {
        console.warn("[Supabase Auth] checkSession: Account is deactivated, signing out.");
        await supabase.auth.signOut();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoadingSession: false,
          lastAuthError: "تم إيقاف حسابك، تواصل مع المشرف العام.",
        });
        return;
      }

      const adminUser: AdminUser = {
        id: user.id,
        username: profile.username || user.email?.split("@")[0] || "admin",
        email: user.email || "",
        fullName: profile.full_name || "مدير النظام",
        role: profile.role === "support" ? "support_staff" : "super_admin",
        avatarUrl: profile.avatar_url,
        lastLoginAt: user.last_sign_in_at || new Date().toISOString(),
        phone: profile.phone || "",
      };

      console.log("[Supabase Auth] checkSession: Verified session for admin:", adminUser.email);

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
        redirectTo: `${window.location.origin}/login`,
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
    console.log("[Supabase Auth Event]", event, session?.user?.email);

    if (event === "SIGNED_OUT") {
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
    } else if (event === "SIGNED_IN" && session?.user) {
      useAuthStore.getState().checkSession();
    }
  });
}
