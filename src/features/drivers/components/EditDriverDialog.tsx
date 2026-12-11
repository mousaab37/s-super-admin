import React, { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { extractSyriaLocalDigits } from "../../../components/shared/SyrianPhoneInput";
import { saveAccountChanges, type AccountFields } from "../../restaurants/api/accountsApi";
import { AccountFieldsForm } from "../../restaurants/components/AccountFieldsForm";
import { useVehicleTypes } from "../../vehicles/hooks/useVehicleTypes";
import { driversApi, type DriverRow } from "../api/driversApi";

const toForm = (d: DriverRow): AccountFields => {
  const digits = extractSyriaLocalDigits(d.phone);
  return { fullName: d.fullName, phone: digits ? `+963${digits}` : "", username: d.username ?? "" };
};

export const EditDriverDialog: React.FC<{
  driver: DriverRow | null;
  onClose: () => void;
  /** Called after a successful save so the caller can reload the list. */
  onSaved: (driverId: string) => void | Promise<void>;
  onResetPassword?: (driver: DriverRow) => void;
}> = ({ driver, onClose, onSaved, onResetPassword }) => {
  const { data: vehicleTypes } = useVehicleTypes();
  const [form, setForm] = useState<AccountFields>({ fullName: "", phone: "", username: "" });
  const [typeId, setTypeId] = useState("");
  const [plate, setPlate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!driver) return;
    setForm(toForm(driver));
    setTypeId(driver.vehicleTypeId ?? "");
    setPlate(driver.plateNumber ?? "");
  }, [driver]);

  if (!driver) return <Dialog open={false} />;

  const options = (vehicleTypes ?? []).filter((t) => t.isActive || t.id === driver.vehicleTypeId);
  const digits = extractSyriaLocalDigits(form.phone).length;
  const valid = form.fullName.trim().length >= 2 && form.username.trim().length >= 3 && digits >= 8;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // Account fields first; a failure there (e.g. username taken) stops the vehicle writes.
      await saveAccountChanges(driver.id, { ...toForm(driver), phone: driver.phone }, form);
      if (typeId && typeId !== driver.vehicleTypeId) await driversApi.setDriverVehicleType(driver.id, typeId);
      if (plate.trim() !== (driver.plateNumber ?? "")) await driversApi.setDriverPlate(driver.id, plate);
      toast.success("تم حفظ بيانات الكابتن");
      onClose();
      await onSaved(driver.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حفظ التعديلات");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>تعديل بيانات الكابتن</DialogTitle>
          <DialogDescription>تغيير اسم المستخدم يغيّر اسم الدخول إلى التطبيق.</DialogDescription>
        </DialogHeader>

        <AccountFieldsForm value={form} onChange={setForm} disabled={saving} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">نوع المركبة</Label>
            <Select value={typeId} onValueChange={setTypeId} disabled={saving || options.length === 0}>
              <SelectTrigger>
                <SelectValue placeholder={driver.vehicleType ?? "اختر النوع"} />
              </SelectTrigger>
              <SelectContent>
                {options.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-plate" className="text-xs font-semibold">
              رقم اللوحة
            </Label>
            <Input
              id="drv-plate"
              dir="ltr"
              value={plate}
              maxLength={20}
              disabled={saving}
              onChange={(e) => setPlate(e.target.value)}
            />
          </div>
        </div>

        {onResetPassword && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full gap-1.5"
            disabled={saving}
            onClick={() => onResetPassword(driver)}
          >
            <KeyRound className="size-3.5" />
            تغيير كلمة السر
          </Button>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
            إلغاء
          </Button>
          <Button size="sm" onClick={() => void save()} disabled={!valid || saving}>
            {saving ? "جارٍ الحفظ..." : "حفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
