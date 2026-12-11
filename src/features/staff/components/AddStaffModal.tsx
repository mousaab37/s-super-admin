import React, { useState } from "react";
import { toast } from "sonner";
import { UserCog, User, KeyRound, Eye, EyeOff, Copy, Check, AtSign, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { SyrianPhoneInput, extractSyriaLocalDigits } from "../../../components/shared/SyrianPhoneInput";
import { generatePassword } from "../../../lib/password";
import { ROLE_LABELS } from "../../../lib/roles";
import { useCreateStaff } from "../hooks/useStaff";
import type { StaffRole } from "../types";

export const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  support: "الطلبات والمطاعم والكباتن والعملاء والعروض والإشعارات، بلا مالية ولا إعدادات.",
  accountant: "المالية والتسويات والعمولات، وقراءة الطلبات والمطاعم والكباتن فقط.",
  admin: "كل شيء.",
};

const INITIAL_FORM = {
  fullName: "",
  phone: "",
  username: "",
  password: "",
  role: "support" as StaffRole,
};

type CreatedInfo = { fullName: string; username: string; password: string; phone: string; role: StaffRole };

interface AddStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddStaffModal: React.FC<AddStaffModalProps> = ({ isOpen, onClose }) => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [created, setCreated] = useState<CreatedInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const createStaff = useCreateStaff();
  const isSubmitting = createStaff.isPending;

  const resetAndClose = () => {
    setForm(INITIAL_FORM);
    setShowPassword(false);
    setCreated(null);
    setCopied(false);
    onClose();
  };

  const handleCopy = () => {
    if (!created) return;
    const text = `بيانات حساب موظف الإدارة:\nالاسم: ${created.fullName}\nالدور: ${ROLE_LABELS[created.role]}\nاسم المستخدم: ${created.username}\nكلمة المرور: ${created.password}\nرقم الهاتف: ${created.phone}`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("تم نسخ بيانات الدخول إلى الحافظة.");
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!form.fullName.trim()) {
      toast.error("يرجى إدخال الاسم الكامل.");
      return;
    }
    if (!form.phone || extractSyriaLocalDigits(form.phone).length < 8) {
      toast.error("يرجى إدخال رقم هاتف سوري صحيح (+963).");
      return;
    }
    if (!/^[a-z0-9_.]{3,30}$/.test(form.username.trim())) {
      toast.error("اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)");
      return;
    }
    if (form.password.length < 8 || form.password.length > 72) {
      toast.error("كلمة المرور من 8 إلى 72 حرفاً");
      return;
    }

    try {
      const account = await createStaff.mutateAsync({
        role: form.role,
        username: form.username.trim(),
        password: form.password,
        full_name: form.fullName.trim(),
        phone: form.phone.trim(),
      });
      setCreated({
        fullName: form.fullName.trim(),
        username: account.username,
        password: form.password,
        phone: form.phone.trim(),
        role: form.role,
      });
      toast.success(`تم إنشاء حساب "${form.fullName.trim()}" بنجاح.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء الحساب");
    }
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
            <div className="h-9 w-9 rounded-lg border border-primary/30 flex items-center justify-center text-primary bg-primary/5">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">إضافة موظف</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                إنشاء حساب دخول للوحة الإدارة باسم مستخدم وكلمة مرور.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {created ? (
          <div className="space-y-4 py-1 text-xs">
            <div className="p-4 rounded-lg border border-success/30 bg-success-soft space-y-2">
              <p className="font-bold text-success-strong">
                تم إنشاء حساب "{created.fullName}" ({ROLE_LABELS[created.role]})
              </p>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">اسم المستخدم</span>
                <span className="font-mono font-semibold" dir="ltr">{created.username}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">كلمة المرور</span>
                <span className="font-mono font-semibold" dir="ltr">{created.password}</span>
              </div>
            </div>
            <p className="text-warning-strong">كلمة المرور لا تُعرض مرة ثانية، سلّمها للموظف الآن.</p>
            <DialogFooter className="pt-3 gap-2 sm:gap-0 border-t">
              <Button type="button" variant="outline" size="sm" onClick={handleCopy} className="text-xs gap-1.5">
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
              <Label htmlFor="staff-name" className="text-xs">الاسم الكامل *</Label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                <Input
                  id="staff-name"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="ps-8 text-xs border-border h-9"
                />
              </div>
            </div>

            <SyrianPhoneInput
              label="رقم الهاتف"
              value={form.phone}
              onChange={(fullPhone) => setForm({ ...form, phone: fullPhone })}
              placeholder="9X XXX XXXX"
              required
              helperText="الرمز الدولي +963 ثابت. اكتب أرقام الهاتف المحلية فقط."
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="staff-username" className="text-xs">اسم المستخدم *</Label>
                <div className="relative">
                  <AtSign className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="staff-username"
                    required
                    dir="ltr"
                    autoComplete="off"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="ps-8 text-xs border-border h-9 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="staff-password" className="text-xs">كلمة المرور *</Label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="staff-password"
                    required
                    dir="ltr"
                    autoComplete="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="8 أحرف على الأقل"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="ps-8 pe-8 text-xs border-border h-9 font-mono"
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
                  onClick={() => {
                    setForm({ ...form, password: generatePassword() });
                    setShowPassword(true);
                  }}
                  className="text-xs text-primary hover:underline cursor-pointer"
                >
                  توليد كلمة مرور
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">الدور</Label>
              <Select value={form.role} onValueChange={(val) => setForm({ ...form, role: val as StaffRole })}>
                <SelectTrigger className="text-xs border-border h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="support">{ROLE_LABELS.support}</SelectItem>
                  <SelectItem value="accountant">{ROLE_LABELS.accountant}</SelectItem>
                  <SelectItem value="admin">{ROLE_LABELS.admin}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-muted-foreground leading-relaxed">
                <span className="font-semibold">{ROLE_LABELS[form.role]}:</span> {ROLE_DESCRIPTIONS[form.role]}
              </p>
              {form.role === "admin" && (
                <p className="flex items-start gap-1.5 text-warning-strong">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>سيملك كل الصلاحيات، ومنها إدارة الموظفين</span>
                </p>
              )}
            </div>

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
              <Button type="submit" size="sm" disabled={isSubmitting} className="text-xs font-medium">
                {isSubmitting ? "جارٍ الإنشاء…" : "تأكيد وإضافة الموظف"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
