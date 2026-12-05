import React, { useState } from "react";
import { Loader2, Pencil, Plus, RefreshCw, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Switch } from "../../../components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import {
  createVehicleType,
  deleteVehicleType,
  updateVehicleType,
  type VehicleType,
} from "../api/vehicleTypesApi";
import { useVehicleTypes, VEHICLE_TYPES_KEY } from "../hooks/useVehicleTypes";

interface Props {
  canEdit: boolean;
}

export const VehicleTypesTab: React.FC<Props> = ({ canEdit }) => {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useVehicleTypes();
  const types = data ?? [];

  /** undefined = مغلقة، null = إضافة، غير ذلك = تعديل */
  const [editing, setEditing] = useState<VehicleType | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [deleting, setDeleting] = useState<VehicleType | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => qc.invalidateQueries({ queryKey: VEHICLE_TYPES_KEY });

  const openAdd = () => {
    const max = types.reduce((m, t) => Math.max(m, t.sortOrder), 0);
    setName("");
    setSortOrder(String(max + 1));
    setEditing(null);
  };
  const openEdit = (t: VehicleType) => {
    setName(t.name);
    setSortOrder(String(t.sortOrder));
    setEditing(t);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || editing === undefined) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("أدخل اسم النوع");
      return;
    }
    const order = Number(sortOrder);
    if (sortOrder.trim() === "" || !Number.isInteger(order)) {
      toast.error("الترتيب: أدخل عدداً صحيحاً");
      return;
    }
    setBusy(true);
    try {
      if (editing === null) {
        await createVehicleType({ name: trimmed, sortOrder: order });
        toast.success("تمت إضافة النوع");
      } else {
        await updateVehicleType(editing.id, { name: trimmed, sortOrder: order });
        toast.success("تم حفظ التعديل");
      }
      setEditing(undefined);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (t: VehicleType, isActive: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await updateVehicleType(t.id, { isActive });
      toast.success(isActive ? "تم تفعيل النوع" : "تم تعطيل النوع");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّرت العملية");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await deleteVehicleType(deleting.id);
      toast.success("تم حذف النوع");
      setDeleting(null);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر الحذف");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="text-primary flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">أنواع المركبات</CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                القائمة التي يختار منها المدير نوع مركبة الكابتن. النوع تسمية فقط ولا يؤثر على الرسوم أو التوزيع.
              </CardDescription>
            </div>
          </div>
          {canEdit && (
            <Button type="button" size="sm" className="gap-1.5 text-xs" onClick={openAdd}>
              <Plus className="w-4 h-4" />
              <span>إضافة نوع</span>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-1 text-xs">
        {isError ? (
          <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5 text-destructive flex items-center justify-between gap-2">
            <span>تعذّر تحميل أنواع المركبات</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 text-xs h-7">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>جارٍ التحميل...</span>
          </div>
        ) : types.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا توجد أنواع مركبات بعد</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 text-start font-medium">الاسم</th>
                  <th className="py-2 text-start font-medium">الترتيب</th>
                  <th className="py-2 text-start font-medium">مفعّل</th>
                  {canEdit && <th className="py-2 text-end font-medium">إجراءات</th>}
                </tr>
              </thead>
              <tbody>
                {types.map((t) => (
                  <tr key={t.id} className="border-b last:border-0">
                    <td className="py-2 font-medium">{t.name}</td>
                    <td className="py-2 font-mono">{t.sortOrder}</td>
                    <td className="py-2">
                      <Switch
                        checked={t.isActive}
                        disabled={!canEdit || busy}
                        onCheckedChange={(v) => void handleToggle(t, v)}
                      />
                    </td>
                    {canEdit && (
                      <td className="py-2">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" title="تعديل" onClick={() => openEdit(t)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="حذف" onClick={() => setDeleting(t)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog open={editing !== undefined} onOpenChange={(o) => !busy && !o && setEditing(undefined)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editing ? "تعديل نوع المركبة" : "إضافة نوع مركبة"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              الاسم يجب ألا يتكرر. الترتيب الأصغر يظهر أولاً.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3 pt-1 text-xs">
            <div className="space-y-1.5">
              <Label htmlFor="vt-name" className="text-xs">الاسم *</Label>
              <Input id="vt-name" value={name} onChange={(e) => setName(e.target.value)} className="text-xs" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vt-order" className="text-xs">الترتيب</Label>
              <Input id="vt-order" type="number" step={1} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} className="font-mono text-xs" />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(undefined)} disabled={busy}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "جارٍ الحفظ..." : "حفظ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(o) => !busy && !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">حذف «{deleting?.name}»؟</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              الأفضل تعطيله. الكباتن الذين يستعملونه سيبقى نصهم دون نوع.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setDeleting(null)} disabled={busy}>
              إلغاء
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={() => void handleDelete()} disabled={busy}>
              {busy ? "جارٍ الحذف..." : "حذف"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
