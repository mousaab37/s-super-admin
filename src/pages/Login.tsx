import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Loader2,
  Globe,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import sombsLogo from "../assets/logo.jpg";
import { useAuthStore } from "../store/authStore";
import { setAppLanguage } from "../lib/i18n";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../components/ui/form";

const loginSchema = z.object({
  email: z
    .string()
    .min(1, "يرجى إدخال البريد الإلكتروني")
    .email("يرجى إدخال بريد إلكتروني صالح (مثال: admin@example.com)"),
  password: z.string().min(1, "يرجى إدخال كلمة المرور"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const Login: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, resendConfirmationEmail, resetPassword, lastAuthError } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(lastAuthError ?? null);
  const [isResending, setIsResending] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const getRedirectPath = () => {
    return (location.state as { from?: { pathname?: string } })?.from?.pathname || "/";
  };

  const onSubmit = async (data: LoginFormValues) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    console.log("[Login UI] Submitting real credentials to Supabase Auth:", {
      email: data.email,
    });

    try {
      const result = await login(data.email, data.password);
      if (result.success) {
        toast.success("تم التحقق وتسجيل الدخول بنجاح");
        navigate(getRedirectPath(), { replace: true });
      } else {
        const err = result.error || "فشل التحقق من بيانات الدخول";
        setErrorMessage(err);
        toast.error(err);
      }
    } catch (err: any) {
      const msg = err?.message || "حدث خطأ غير متوقع أثناء تسجيل الدخول";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    const emailVal = form.getValues("email").trim();
    if (!emailVal || !emailVal.includes("@")) {
      toast.error("يرجى كتابة البريد الإلكتروني أولاً لإعادة إرسال رابط التأكيد");
      return;
    }
    setIsResending(true);
    try {
      const res = await resendConfirmationEmail(emailVal);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleResetPassword = async () => {
    const emailVal = form.getValues("email").trim();
    if (!emailVal || !emailVal.includes("@")) {
      toast.error("يرجى كتابة البريد الإلكتروني أولاً لإرسال رابط إعادة التعيين");
      return;
    }
    setIsResetting(true);
    try {
      const res = await resetPassword(emailVal);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setIsResetting(false);
    }
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === "ar" ? "en" : "ar";
    setAppLanguage(nextLang);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background relative">
      {/* Language Toggle in Top Corner */}
      <div className="absolute top-4 end-4 z-10">
        <Button
          variant="outline"
          size="sm"
          onClick={toggleLanguage}
          className="gap-1.5 bg-card/80 text-xs"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{i18n.language === "ar" ? "English" : "العربية"}</span>
        </Button>
      </div>

      <div className="w-full max-w-md z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white border border-border/80 mb-3 p-1.5 overflow-hidden">
            <img src={sombsLogo} alt="Sombs Logo" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            {t("app.name")} (Sombs)
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            لوحة الإدارة والمشرفين • مصادقة حقيقية
          </p>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="space-y-1.5 pb-4 border-b border-border/60">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <span>تسجيل دخول المشرف</span>
              </CardTitle>
            </div>
            <CardDescription className="text-xs leading-normal">
              يتم التحقق من الحساب وكلمة المرور مباشرة.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {/* Error alert */}
            {errorMessage && (
              <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="leading-relaxed font-medium">{errorMessage}</div>
                </div>

                {errorMessage.includes("تأكيد") && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResendConfirmation}
                    disabled={isResending}
                    className="mt-1 h-7 text-xs border-destructive/40 text-destructive hover:bg-destructive/20 gap-1.5"
                  >
                    {isResending ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    <span>إعادة إرسال رابط تفعيل البريد الإلكتروني</span>
                  </Button>
                )}
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
                {/* Email Field */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        البريد الإلكتروني المسجل
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          <Input
                            type="email"
                            placeholder="name@example.com"
                            autoComplete="email"
                            className="ps-9 pe-3 h-10 text-sm"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Password Field */}
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-xs font-semibold">
                          كلمة المرور
                        </FormLabel>
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          disabled={isResetting}
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>نسيت كلمة المرور؟</span>
                        </button>
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            className="ps-9 pe-10 h-10 text-sm"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 focus:outline-none"
                            aria-label="Toggle password visibility"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Submit Real Authentication Button */}
                <Button
                  type="submit"
                  className="w-full h-10 text-sm font-semibold mt-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin me-2" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <span>تسجيل الدخول</span>
                  )}
                </Button>
              </form>
            </Form>

          </CardContent>
        </Card>

        {/* Footer info */}
        <p className="text-center text-xs text-muted-foreground mt-5">
          © {new Date().getFullYear()} سمبس لتوصيل الطلبات • Sombs Delivery Platform
        </p>
      </div>
    </div>
  );
};
