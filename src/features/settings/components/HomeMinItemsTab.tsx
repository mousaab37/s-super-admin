import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../../lib/supabase/client";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";

const KEY = "home_section_min_items";

const SECTIONS = [
  { id: "offers", label: "العروض" },
  { id: "nearby", label: "لبابك بـ30 دقيقة" },
  { id: "featured", label: "نرشّحها لك" },
  { id: "trending", label: "شائع على سُمبس" },
  { id: "save_on_meal", label: "وفّر على وجبتك" },
  { id: "order_again", label: "اطلب مجدداً" },
  { id: "familiar_brands", label: "علامات مألوفة" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];
type Form = Record<SectionId, string>;

const parse = (v: string): number | null => {
  const n = Number(v);
  return v.trim() !== "" && Number.isInteger(n) && n >= 1 && n <= 10 ? n : null;
};

async function load() {
  const [cfg, radius, offers, discounts, featured] = await Promise.all([
    supabase.from("app_settings").select("value").eq("key", KEY).maybeSingle(),
    supabase.from("app_settings").select("value").eq("key", "nearby_radius_km").maybeSingle(),
    supabase.from("platform_offers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("scope", "restaurants"),
    supabase.from("item_discounts").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("restaurants").select("id", { count: "exact", head: true }).eq("is_active", true).eq("is_featured", true),
  ]);
  const err = cfg.error ?? radius.error ?? offers.error ?? discounts.error ?? featured.error;
  if (err) throw err;
  return {
    value: (cfg.data?.value ?? {}) as Partial<Record<SectionId, number>>,
    radius: radius.data?.value as number | undefined,
    counts: { offers: offers.count ?? 0, save_on_meal: discounts.count ?? 0, featured: featured.count ?? 0 },
  };
}

interface Props {
  canEdit: boolean;
  userId: string | null;
  onDirtyChange: (dirty: boolean) => void;
}

export const HomeMinItemsTab: React.FC<Props> = ({ canEdit, userId, onDirtyChange }) => {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["home-section-min-items"], queryFn: load });
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (q.data && !form) {
      setForm(Object.fromEntries(SECTIONS.map((s) => [s.id, String(q.data.value[s.id] ?? "")])) as Form);
    }
  }, [q.data, form]);

  const dirty = !!q.data && !!form && SECTIONS.some((s) => form[s.id] !== String(q.data.value[s.id] ?? ""));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const save = async () => {
    if (!q.data || !form) return;
    const next: Record<string, number> = {};
    for (const s of SECTIONS) {
      const n = parse(form[s.id]);
      if (n === null) return toast.error(`«${s.label}»: أدخل رقماً صحيحاً من 1 إلى 10`);
      next[s.id] = n;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("app_settings")
      .update({ value: { ...q.data.value, ...next }, updated_at: new Date().toISOString(), updated_by: userId })
      .eq("key", KEY)
      .select("key");
    setSaving(false);
    if (error || !data?.length) return toast.error("تعذّر الحفظ، تحقّق من صلاحياتك");
    toast.success("تم حفظ أقسام الشاشة الرئيسية");
    setForm(null);
    qc.invalidateQueries({ queryKey: ["home-section-min-items"] });
  };

  const available = (id: SectionId): string => {
    const d = q.data;
    if (!d) return "";
    if (id === "nearby") return `يعتمد على موقع الزبون، نصف القطر الحالي ${d.radius ?? "؟"} كم`;
    if (id === "offers" || id === "save_on_meal" || id === "featured") return `المتاح الآن: ${d.counts[id]}`;
    return "";
  };

  if (q.isLoading || (q.data && !form)) {
    return <Loader2 className="mx-auto my-10 h-5 w-5 animate-spin text-muted-foreground" />;
  }
  if (q.isError || !form) return <p className="py-10 text-center text-sm text-destructive">تعذّر تحميل الإعدادات</p>;

  return (
    <Card className="border">
      <CardHeader>
        <CardTitle>أقسام الشاشة الرئيسية</CardTitle>
        <CardDescription>يختفي القسم إذا كان عدد عناصره أقل من هذا الرقم (من 1 إلى 10).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {SECTIONS.map((s) => (
          <div key={s.id} className="grid items-center gap-2 sm:grid-cols-[14rem_6rem_1fr]">
            <Label htmlFor={`hm-${s.id}`}>{s.label}</Label>
            <Input
              id={`hm-${s.id}`}
              type="number"
              min={1}
              max={10}
              step={1}
              disabled={!canEdit || saving}
              value={form[s.id]}
              onChange={(e) => setForm({ ...form, [s.id]: e.target.value })}
            />
            <span className="text-xs text-muted-foreground">{available(s.id)}</span>
          </div>
        ))}
        {canEdit && (
          <Button onClick={save} disabled={!dirty || saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            حفظ
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
