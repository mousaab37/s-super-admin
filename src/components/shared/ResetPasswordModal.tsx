import React, { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Eye, EyeOff, Copy, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { resetAccountPassword } from "../../features/restaurants/api/accountsApi";
import { generatePassword } from "../../lib/password";

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  displayName: string;
  username: string | null;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  userId,
  displayName,
  username,
}) => {
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState<{ username: string | null; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const resetAndClose = () => {
    setPassword("");
    setReason("");
    setShowPassword(false);
    setDone(null);
    setCopied(false);
    onClose();
  };

  const canSubmit = password.length >= 8 && reason.trim().length >= 5 && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const res = await resetAccountPassword({
        user_id: userId,
        password,
        reason: reason.trim(),
      });
      setDone({ username: res.username ?? username, password });
      toast.success("تم تغيير كلمة السر");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "تعذّر تغيير كلمة السر");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!done) return;
    const text = `🔑 بيانات الدخول الجديدة:\nالاسم: ${displayName}\nاسم المستخدم: ${done.username ?? "—"}\nكلمة المرور: ${done.password}`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("تم نسخ بيانات الدخول إلى الحافظة.");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) resetAndClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl border border-primary/30 flex items-center justify-center text-primary bg-primary/5">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                إعادة تعيين كلمة السر: {displayName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {username ? (
                  <span dir="ltr" className="font-mono">{username}</span>
                ) : (
                  "ضع كلمة سر جديدة للحساب."
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {done ? (
          <div className="space-y-4 py-1 text-xs">
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">اسم المستخدم</span>
                <span className="font-mono font-semibold" dir="ltr">{done.username ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">كلمة السر الجديدة</span>
                <span className="font-mono font-semibold" dir="ltr">{done.password}</span>
              </div>
            </div>
            <p className="text-amber-700 dark:text-amber-300">
              كلمة المرور لا تُعرض مرة ثانية، سلّمها للكابتن الآن.
            </p>
            <DialogFooter className="pt-3 gap-2 sm:gap-0 border-t">
              <Button type="button" variant="outline" size="sm" onClick={handleCopyCredentials} className="text-xs gap-1.5">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                نسخ بيانات الدخول
              </Button>
              <Button type="button" size="sm" onClick={resetAndClose} className="text-xs">
                تم
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 py-1 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="reset-password" className="text-xs">
                كلمة السر الجديدة * (8 أحرف على الأقل)
              </Label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                <Input
                  id="reset-password"
                  dir="ltr"
                  autoComplete="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  className="ps-8 pe-8 text-xs bg-white dark:bg-card border-border h-9 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute end-2 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  title={showPassword ? "إخفاء" : "إظهار"}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setPassword(generatePassword());
                  setShowPassword(true);
                }}
                className="text-[11px] text-primary hover:underline cursor-pointer"
              >
                توليد كلمة مرور
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-reason" className="text-xs">
                السبب * (5 أحرف على الأقل)
              </Label>
              <Textarea
                id="reset-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <p className="text-muted-foreground">
              الجلسة المفتوحة حالياً على جهاز الكابتن لا تُغلق تلقائياً. لطرده فوراً استعمل إيقاف الحساب.
            </p>

            <DialogFooter className="pt-3 gap-2 sm:gap-0 border-t">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetAndClose}
                disabled={isSubmitting}
                className="text-xs"
              >
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={!canSubmit} className="text-xs">
                {isSubmitting ? "جارٍ التغيير…" : "تغيير كلمة السر"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
