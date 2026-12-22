import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, MapPin, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "../components/shared/PageHeader";
import { ConfirmDialog } from "../components/shared/ConfirmDialog";
import { SearchInput } from "../components/shared/SearchInput";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { useAuthStore } from "../store/authStore";
import { hasPermission } from "../lib/roles";
import { cn, matchesSearch } from "../lib/utils";
import { useCreateZone, useDeleteZone, useUpdateZone, useZones } from "../features/zones/hooks/useZones";
import { ZonesOverviewMap } from "../features/zones/components/ZonesOverviewMap";
import { PolygonEditor } from "../features/zones/components/PolygonEditor";
import { useUnsavedChangesGuard } from "../features/zones/hooks/useUnsavedChangesGuard";
import { zoneColor } from "../features/zones/zoneColors";
import type { PartMeta, Polygon, Zone } from "../features/zones/types";
import { getServiceAreasEnforced, setServiceAreasEnforced } from "../features/settings/api/platformSettingsApi";
import { restaurantsSupabaseApi } from "../features/restaurants/api/restaurantsSupabaseApi";

type Draft = {
  zoneId: string | null; // null = new zone
  name: string;
  isActive: boolean;
  parts: Polygon[];
  partMeta: PartMeta[];
  session: number;
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "حدث خطأ غير متوقع");

export function ZonesPage() {
  const user = useAuthStore((s) => s.user);
  const canEdit = hasPermission(user, "settings.edit");
  const zonesQ = useZones();
  const createM = useCreateZone();
  const updateM = useUpdateZone();
  const deleteM = useDeleteZone();

  const qc = useQueryClient();
  const enforcedQ = useQuery({ queryKey: ["service-areas-enforced"], queryFn: getServiceAreasEnforced });
  const enforced = enforcedQ.data === true;
  const [enforceBusy, setEnforceBusy] = useState(false);
  // null = no dialog; otherwise the dialog target value and the restaurants outside all areas
  const [enforceDialog, setEnforceDialog] = useState<{ next: boolean; outside: string[] } | null>(null);

  const zones = useMemo(() => zonesQ.data ?? [], [zonesQ.data]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [toDelete, setToDelete] = useState<Zone | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null); // action awaiting discard confirmation

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  useUnsavedChangesGuard(Boolean(draft) && dirty);

  const guard = (action: () => void) => {
    if (draft && dirty) setPending(() => action);
    else action();
  };

  const startEdit = (z: Zone) => {
    setSelectedId(z.id);
    setDraft({ zoneId: z.id, name: z.name, isActive: z.isActive, parts: z.parts, partMeta: z.partMeta, session: Date.now() });
    setDirty(false);
  };

  const closeEditor = () => {
    setDraft(null);
    setDirty(false);
  };

  const patchDraft = (p: Partial<Draft>) => {
    setDraft((d) => (d ? { ...d, ...p } : d));
    setDirty(true);
  };

  const handleCreateStart = () => {
    const name = newName.trim();
    if (!name) {
      toast.error("اكتب اسم المنطقة");
      return;
    }
    setNewOpen(false);
    setNewName("");
    setSelectedId(null);
    setDraft({ zoneId: null, name, isActive: true, parts: [], partMeta: [], session: Date.now() });
    setDirty(true);
  };

  const handleSave = async () => {
    if (!draft) return;
    if (!draft.name.trim()) {
      toast.error("اكتب اسم المنطقة");
      return;
    }
    try {
      if (draft.zoneId === null) {
        const z = await createM.mutateAsync({ name: draft.name, parts: draft.parts, partMeta: draft.partMeta, isActive: draft.isActive });
        setSelectedId(z.id);
      } else {
        await updateM.mutateAsync({
          id: draft.zoneId,
          patch: { name: draft.name, geometry: { parts: draft.parts, partMeta: draft.partMeta }, isActive: draft.isActive },
        });
      }
      toast.success("تم حفظ المنطقة");
      closeEditor();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const handleToggle = async (z: Zone, v: boolean) => {
    try {
      await updateM.mutateAsync({ id: z.id, patch: { isActive: v } });
      toast.success(v ? "تم تفعيل المنطقة" : "تم تعطيل المنطقة");
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteM.mutateAsync(toDelete.id);
      toast.success("تم حذف المنطقة");
      if (selectedId === toDelete.id) setSelectedId(null);
      if (draft?.zoneId === toDelete.id) closeEditor();
      setToDelete(null);
    } catch (e) {
      toast.error(errMsg(e));
      setToDelete(null);
    }
  };

  const handleEnforceToggle = async (next: boolean) => {
    if (!next) {
      setEnforceDialog({ next, outside: [] });
      return;
    }
    setEnforceBusy(true);
    try {
      const { data, error } = await restaurantsSupabaseApi.getRestaurants();
      if (error) throw error;
      const outside = data.filter((r) => r.areaKnown && !r.areaId).map((r) => r.restaurantName);
      setEnforceDialog({ next, outside });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEnforceBusy(false);
    }
  };

  const confirmEnforce = async () => {
    if (!enforceDialog) return;
    setEnforceBusy(true);
    try {
      await setServiceAreasEnforced(enforceDialog.next, user?.id ?? null);
      await qc.invalidateQueries({ queryKey: ["service-areas-enforced"] });
      toast.success(enforceDialog.next ? "تم تفعيل قيود مناطق الخدمة" : "تم تعطيل قيود مناطق الخدمة");
      setEnforceDialog(null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEnforceBusy(false);
    }
  };

  const saving = createM.isPending || updateM.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title="مناطق الخدمة"
        subtitle="المنطقة المعطّلة لا تُعتبر ضمن الخدمة."
        actions={
          canEdit && !draft ? (
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" /> منطقة جديدة
            </Button>
          ) : undefined
        }
      />

      <Card className="p-4 flex items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="font-semibold text-foreground">تطبيق مناطق الخدمة</p>
          <p className="text-xs text-muted-foreground">
            {enforcedQ.isError
              ? "تعذّر قراءة حالة القيود"
              : enforced
              ? "الزبون يرى مطاعم منطقته فقط، والمطاعم الجديدة يجب أن تكون داخل منطقة"
              : "الطلبات مفتوحة من كل المواقع. فعّل القيود بعد رسم كل المناطق"}
          </p>
        </div>
        <Switch
          checked={enforced}
          disabled={!canEdit || enforcedQ.isLoading || enforcedQ.isError || enforceBusy}
          onCheckedChange={handleEnforceToggle}
          aria-label="تطبيق مناطق الخدمة"
        />
      </Card>

      {zonesQ.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" /> جارٍ التحميل...
        </div>
      ) : zonesQ.isError ? (
        <Card className="p-6 text-center space-y-3">
          <p className="text-destructive">{errMsg(zonesQ.error)}</p>
          <Button variant="outline" onClick={() => zonesQ.refetch()}>إعادة المحاولة</Button>
        </Card>
      ) : draft ? (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="zone-name">اسم المنطقة</Label>
              <Input id="zone-name" value={draft.name} onChange={(e) => patchDraft({ name: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={draft.isActive} onCheckedChange={(v) => patchDraft({ isActive: v })} />
              <span>{draft.isActive ? "مفعّلة" : "معطّلة"}</span>
            </label>
            <div className="flex gap-2">
              <Button onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} حفظ المنطقة
              </Button>
              <Button variant="outline" onClick={() => guard(closeEditor)} disabled={saving}>
                <X className="w-4 h-4" /> إلغاء
              </Button>
            </div>
          </Card>
          <PolygonEditor
            key={draft.session}
            parts={draft.parts}
            partMeta={draft.partMeta}
            onChange={(parts, partMeta) => patchDraft({ parts, partMeta })}
            otherZones={zones.filter((z) => z.id !== draft.zoneId)}
            fitKey={String(draft.session)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
          <div className="space-y-2 order-2 lg:order-1">
            {zones.length === 0 ? (
              <Card className="p-6 text-center text-sm text-muted-foreground">لا توجد مناطق بعد.</Card>
            ) : (
              <SearchInput value={search} onChange={setSearch} placeholder="بحث باسم المنطقة..." className="sm:w-full" />
            )}
            {zones.length > 0 && !zones.some((z) => matchesSearch(search, z.name)) && (
              <Card className="p-6 text-center text-sm text-muted-foreground">لا نتائج</Card>
            )}
            {/* الفهرس من القائمة الكاملة كي يبقى لون المنطقة مطابقاً للخريطة */}
            {zones.map((z, i) => matchesSearch(search, z.name) && (
              <Card
                key={z.id}
                onClick={() => setSelectedId(z.id)}
                className={cn(
                  "p-3 space-y-2 cursor-pointer transition-colors",
                  selectedId === z.id && "border-primary ring-1 ring-primary/40"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ background: zoneColor(i, z.isActive) }}
                    />
                    <span className="font-semibold text-foreground truncate">{z.name}</span>
                  </div>
                  <Badge variant={z.isActive ? "success" : "secondary"}>{z.isActive ? "مفعّلة" : "معطّلة"}</Badge>
                </div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {z.parts.length} جزء
                </p>
                {z.parts.length === 0 && (
                  <p className="text-xs text-amber-600 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> لم تُرسم حدودها بعد
                  </p>
                )}
                {canEdit && (
                  <div className="flex items-center justify-between pt-1" onClick={(e) => e.stopPropagation()}>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch
                        checked={z.isActive}
                        disabled={updateM.isPending}
                        onCheckedChange={(v) => handleToggle(z, v)}
                      />
                      {z.isActive ? "تعطيل" : "تفعيل"}
                    </label>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => startEdit(z)}>
                        <Pencil className="w-3.5 h-3.5" /> تعديل
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-destructive"
                        onClick={() => setToDelete(z)}
                        aria-label="حذف المنطقة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
          <div className="h-[420px] lg:h-[620px] rounded-lg overflow-hidden border border-border bg-muted order-1 lg:order-2">
            <ZonesOverviewMap zones={zones} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
        </div>
      )}

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>منطقة جديدة</DialogTitle>
            <DialogDescription>اكتب اسم المنطقة ثم ارسم حدودها على الخريطة.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="new-zone-name">اسم المنطقة</Label>
            <Input
              id="new-zone-name"
              value={newName}
              placeholder="مثل: دير الزور"
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateStart()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>إلغاء</Button>
            <Button onClick={handleCreateStart}>متابعة</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="حذف المنطقة"
        description={`حذف المنطقة "${toDelete?.name ?? ""}"؟ المطاعم والزبائن فيها سيصبحون خارج الخدمة`}
        confirmLabel="حذف"
        isLoading={deleteM.isPending}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={enforceDialog !== null}
        onOpenChange={(o) => !o && setEnforceDialog(null)}
        title={enforceDialog?.next ? "تفعيل قيود مناطق الخدمة" : "تعطيل قيود مناطق الخدمة"}
        description={
          !enforceDialog
            ? ""
            : !enforceDialog.next
            ? "ستُفتح الطلبات من كل المواقع ويعرض التطبيق كل المطاعم. متابعة؟"
            : enforceDialog.outside.length === 0
            ? "سيرى الزبون مطاعم منطقته فقط، ولن تُقبل مطاعم جديدة خارج المناطق. متابعة؟"
            : `هذه المطاعم لن تستقبل طلبات بعد التفعيل حتى تُرسم منطقتها: ${enforceDialog.outside.join("، ")}`
        }
        confirmLabel={enforceDialog?.next ? "تفعيل" : "تعطيل"}
        variant={enforceDialog?.next && enforceDialog.outside.length > 0 ? "destructive" : "default"}
        isLoading={enforceBusy}
        onConfirm={confirmEnforce}
      />

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="تغييرات غير محفوظة"
        description="لديك تغييرات لم تُحفظ بعد. هل تريد الخروج وتجاهلها؟"
        confirmLabel="تجاهل التغييرات"
        onConfirm={() => {
          const a = pending;
          setPending(null);
          a?.();
        }}
      />
    </div>
  );
}

export default ZonesPage;
