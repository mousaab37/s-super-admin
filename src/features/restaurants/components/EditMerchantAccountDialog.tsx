import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "../../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { extractSyriaLocalDigits } from "../../../components/shared/SyrianPhoneInput";
import { supabase } from "../../../lib/supabase/client";
import { saveAccountChanges, type AccountFields } from "../api/accountsApi";
import { AccountFieldsForm } from "./AccountFieldsForm";

/** Edits the merchant (vendor) account: name, phone, username. Loads the profile by id. */
export const EditMerchantAccountDialog: React.FC<{
  userId: string | null;
  onClose: () => void;
  onSaved?: () => void;
}> = ({ userId, onClose, onSaved }) => {
  const [initial, setInitial] = useState<AccountFields | null>(null);
  const [form, setForm] = useState<AccountFields>({ fullName: "", phone: "", username: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setInitial(null);
    if (!userId) return;
    let cancelled = false;
    void supabase
      .from("profiles")
      .select("id, full_name, phone, username")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          toast.error("تعذّر تحميل بيانات حساب التاجر");
          onClose();
          return;
        }
        const f = {
          fullName: data.full_name ?? "",
          phone: data.phone ?? "",
          username: data.username ?? "",
        };
        setInitial(f);
        const digits = extractSyriaLocalDigits(f.phone);
        setForm({ ...f, phone: digits ? `+963${digits}` : "" });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const phoneDigits = extractSyriaLocalDigits(form.phone).length;
  const valid = form.fullName.trim().length >= 2 && form.username.trim().length >= 3 && phoneDigits >= 8;

  const save = async () => {
    if (!userId || !initial || saving) return;
    setSaving(true);
    try {
      const changed = await saveAccountChanges(userId, initial, form);
      toast.success(changed ? "تم حفظ بيانات حساب التاجر" : "لا توجد تغييرات");
      if (changed) onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر حفظ التعديلات");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={userId !== null} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>تعديل حساب التاجر</DialogTitle>
          <DialogDescription>
            بيانات صاحب الحساب فقط. بيانات المطعم نفسه تُعدَّل من «تعديل البيانات العامة».
          </DialogDescription>
        </DialogHeader>
        {initial ? (
          <AccountFieldsForm value={form} onChange={setForm} disabled={saving} />
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">جارٍ التحميل...</p>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>
            إلغاء
          </Button>
          <Button size="sm" onClick={() => void save()} disabled={!initial || !valid || saving}>
            {saving ? "جارٍ الحفظ..." : "حفظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
