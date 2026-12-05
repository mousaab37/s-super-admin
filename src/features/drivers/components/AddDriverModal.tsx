import React, { useState } from "react";
import { toast } from "sonner";
import { Bike, Car, User, KeyRound, Eye, EyeOff, Copy, Check, AtSign } from "lucide-react";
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
import { createDriverAccount } from "../../restaurants/api/accountsApi";
import { generatePassword } from "../../../lib/password";
import { useVehicleTypes } from "../../vehicles/hooks/useVehicleTypes";

interface AddDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const INITIAL_FORM = {
  fullName: "",
  phone: "",
  username: "",
  password: "",
  vehicleType: "",
  vehiclePlate: "",
};

type CreatedInfo = { fullName: string; username: string; password: string; phone: string };

export const AddDriverModal: React.FC<AddDriverModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const { data: allTypes, isLoading: typesLoading } = useVehicleTypes();
  const activeTypes = (allTypes ?? []).filter((t) => t.isActive);
  const noActiveTypes = !typesLoading && activeTypes.length === 0;
  const selectedType =
    activeTypes.find((t) => t.name === formData.vehicleType)?.name ?? activeTypes[0]?.name ?? "";

  const resetAndClose = () => {
    setFormData(INITIAL_FORM);
    setShowPassword(false);
    setCreated(null);
    setCopied(false);
    onClose();
  };

  const handleCopyCredentials = () => {
    if (!created) return;
    const text = `🛵 بيانات حساب كابتن التوصيل:\nالاسم: ${created.fullName}\nاسم المستخدم: ${created.username}\nكلمة المرور: ${created.password}\nرقم الهاتف: ${created.phone}`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("تم نسخ بيانات الدخول إلى الحافظة.");
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.fullName.trim()) {
      toast.error("يرجى إدخال اسم الكابتن بالكامل.");
      return;
    }
    const localDigits = extractSyriaLocalDigits(formData.phone);
    if (!formData.phone || localDigits.length < 8) {
      toast.error("يرجى إدخال رقم هاتف سوري صحيح للكابتن (+963).");
      return;
    }
    if (!/^[a-z0-9_.]{3,30}$/.test(formData.username.trim())) {
      toast.error("اسم المستخدم: حروف إنجليزية صغيرة وأرقام و _ و . فقط (3–30)");
      return;
    }
    if (formData.password.length < 8) {
      toast.error("كلمة المرور 8 أحرف على الأقل");
      return;
    }
    if (!selectedType) {
      toast.error("أضف نوع مركبة من الإعدادات أولاً");
      return;
    }
    if (!formData.vehiclePlate.trim()) {
      toast.error("يرجى إدخال رقم لوحة المركبة.");
      return;
    }

    setIsSubmitting(true);
    try {
      const account = await createDriverAccount({
        username: formData.username.trim(),
        password: formData.password,
        full_name: formData.fullName.trim(),
        phone: formData.phone.trim(),
        vehicle_type: selectedType,
        plate_number: formData.vehiclePlate.trim(),
      });
      setCreated({
        fullName: formData.fullName.trim(),
        username: account.username,
        password: formData.password,
        phone: formData.phone.trim(),
      });
      toast.success(`تم إنشاء حساب الكابتن "${formData.fullName.trim()}" بنجاح.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء الحساب");
    } finally {
      setIsSubmitting(false);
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
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">
                إضافة كابتن توصيل جديد (Add Courier)
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                إنشاء حساب دخول للكابتن (اسم مستخدم وكلمة مرور) وتسجيل بيانات المركبة ورقم الهاتف السوري (+963).
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {created ? (
          <div className="space-y-4 py-1 text-xs">
            <div className="p-4 rounded-lg border border-success/30 bg-success-soft space-y-2">
              <p className="font-bold text-success">
                تم إنشاء حساب الكابتن "{created.fullName}"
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
            <p className="text-warning">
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
              <Label htmlFor="driver-name" className="text-xs">
                اسم الكابتن بالكامل *
              </Label>
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                <Input
                  id="driver-name"
                  required
                  placeholder="مثال: يوسف الأحمد"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="ps-8 text-xs border-border h-9"
                />
              </div>
            </div>

            <div>
              <SyrianPhoneInput
                label="رقم الهاتف السوري للكابتن"
                value={formData.phone}
                onChange={(fullPhone) => setFormData({ ...formData, phone: fullPhone })}
                placeholder="9X XXX XXXX"
                required
                helperText="الرمز الدولي +963 ثابت ومغلق. اكتب أرقام الهاتف المحلية فقط."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="driver-username" className="text-xs">
                  اسم المستخدم *
                </Label>
                <div className="relative">
                  <AtSign className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="driver-username"
                    required
                    dir="ltr"
                    autoComplete="off"
                    placeholder="yousef.ahmad"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="ps-8 text-xs border-border h-9 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="driver-password" className="text-xs">
                  كلمة المرور *
                </Label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="driver-password"
                    required
                    dir="ltr"
                    autoComplete="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="8 أحرف على الأقل"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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
                    setFormData({ ...formData, password: generatePassword() });
                    setShowPassword(true);
                  }}
                  className="text-xs text-primary hover:underline cursor-pointer"
                >
                  توليد كلمة مرور
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">نوع وسيلة النقل</Label>
                <Select
                  value={selectedType}
                  onValueChange={(val) => setFormData({ ...formData, vehicleType: val })}
                  disabled={activeTypes.length === 0}
                >
                  <SelectTrigger className="text-xs border-border h-9">
                    <SelectValue placeholder={typesLoading ? "جارٍ التحميل..." : "—"} />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTypes.map((t) => (
                      <SelectItem key={t.id} value={t.name}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {noActiveTypes && (
                  <p className="text-xs text-destructive">أضف نوع مركبة من الإعدادات أولاً</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vehicle-plate" className="text-xs">
                  رقم اللوحة *
                </Label>
                <div className="relative">
                  <Car className="w-3.5 h-3.5 absolute start-2.5 top-2.5 text-muted-foreground pointer-events-none" />
                  <Input
                    id="vehicle-plate"
                    required
                    placeholder="دير الزور 12345"
                    value={formData.vehiclePlate}
                    onChange={(e) => setFormData({ ...formData, vehiclePlate: e.target.value })}
                    className="ps-8 text-xs border-border h-9"
                  />
                </div>
              </div>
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
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || typesLoading || noActiveTypes}
                className="text-xs bg-primary text-primary-foreground font-medium"
              >
                {isSubmitting ? "جارٍ الإنشاء…" : "تأكيد وإضافة الكابتن"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
