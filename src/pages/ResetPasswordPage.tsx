import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase/client";
import { isValidPassword } from "../lib/password";
import { isRecoveryPending } from "../lib/recovery";
import { useAuthStore } from "../store/authStore";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      // initialize() returns how the link in the URL was read, e.g. an expired one.
      const { error } = await supabase.auth.initialize();
      const { data } = await supabase.auth.getSession();
      setStatus(!error && data.session && isRecoveryPending() ? "ready" : "invalid");
    })().catch((err) => {
      console.error("[Reset Password] Session read failed:", err);
      setStatus("invalid");
    });
  }, []);

  const mismatch = confirm !== "" && password !== confirm;
  const canSubmit = isValidPassword(password) && password === confirm && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        console.error("[Reset Password] Update failed:", error.message);
        toast.error(
          error.code === "same_password"
            ? "كلمة السر الجديدة يجب أن تختلف عن الحالية"
            : "تعذّر تغيير كلمة السر",
        );
        return;
      }
      await logout();
      toast.success("تم تغيير كلمة السر، سجّل الدخول بالكلمة الجديدة");
      navigate("/login", { replace: true });
    } catch (err) {
      console.error("[Reset Password] Update failed:", err);
      toast.error("تعذّر تغيير كلمة السر");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === "checking") {
    return (
      <div role="status" className="min-h-screen w-full flex flex-col items-center justify-center gap-3 bg-background p-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-xs text-muted-foreground">جاري التحقق من الرابط...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="pb-4 border-b border-border/60">
          <CardTitle className="text-lg font-bold">كلمة سر جديدة</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {status === "invalid" ? (
            <div className="space-y-3 text-sm">
              <div role="alert" className="flex items-start gap-2 text-destructive">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>الرابط غير صالح أو انتهت مدته</span>
              </div>
              <Link to="/login" className="text-primary hover:underline text-xs">
                العودة إلى تسجيل الدخول
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="new-password" className="text-xs">
                  كلمة السر الجديدة * (8 أحرف على الأقل)
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password" className="text-xs">
                  تأكيد كلمة السر *
                </Label>
                <Input
                  id="confirm-password"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  disabled={isSubmitting}
                  aria-invalid={mismatch}
                />
                {mismatch && <p className="text-xs text-destructive">كلمتا السر غير متطابقتين</p>}
              </div>
              <Button type="submit" className="w-full" disabled={!canSubmit}>
                {isSubmitting ? "جارٍ التغيير…" : "تغيير كلمة السر"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
