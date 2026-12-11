import React, { useId } from "react";
import { Bike, ExternalLink, Smartphone, Store, type LucideIcon } from "lucide-react";
import { toLatinDigits } from "../../../lib/utils";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  SUPPORT_CONTACT_TYPE_LABELS,
  type SupportContactType,
} from "../api/contactSettingsApi";

export const INFO_FIELDS = [
  { field: "contactCustomer", label: "الزبون" },
  { field: "contactRestaurant", label: "المطعم" },
  { field: "contactDriver", label: "السائق" },
] as const;

export const SUPPORT_FIELDS = [
  { field: "supportContactRestaurant", label: "المطعم" },
  { field: "supportContactDriver", label: "السائق" },
] as const;

export const JOIN_FIELDS = [
  { field: "joinDriverUrl", label: "انضم كسائق" },
  { field: "joinRestaurantUrl", label: "انضم كمطعم" },
] as const;

export type InfoField = (typeof INFO_FIELDS)[number]["field"];
export type SupportField = (typeof SUPPORT_FIELDS)[number]["field"];
export type JoinField = (typeof JOIN_FIELDS)[number]["field"];

export interface InfoForm {
  phone: string;
  email: string;
}

export interface SupportForm {
  type: SupportContactType | "";
  value: string;
}

/** بطاقة لكل تطبيق: ما يُضبط له من الأقسام */
export const APP_SECTIONS: {
  id: string;
  title: string;
  icon: LucideIcon;
  info: InfoField;
  support?: SupportField;
  join?: boolean;
}[] = [
  { id: "customer", title: "تطبيق الزبون", icon: Smartphone, info: "contactCustomer", join: true },
  { id: "restaurant", title: "تطبيق المطعم", icon: Store, info: "contactRestaurant", support: "supportContactRestaurant" },
  { id: "driver", title: "تطبيق السائق", icon: Bike, info: "contactDriver", support: "supportContactDriver" },
];

/** ما سيفتحه التطبيق عند الضغط على زر الدعم */
export const supportTarget = (type: SupportContactType, value: string) =>
  type === "whatsapp" ? `https://wa.me/${value.replace(/^\+/, "")}` : type === "phone" ? `tel:${value}` : value;

const NONE = "none";

/** قيمة لاتينية (رقم/رابط/بريد) داخل واجهة RTL: تُكتب LTR وتُحاذى يميناً */
const LTR_INPUT = "font-mono text-sm text-right h-10";

export const Field: React.FC<{
  label: string;
  hint?: string;
  children: (id: string) => React.ReactNode;
}> = ({ label, hint, children }) => {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {children(id)}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
};

export const SectionTitle: React.FC<{ title: string; description?: string }> = ({ title, description }) => (
  <div className="space-y-0.5">
    <h3 className="text-sm font-semibold text-foreground">{title}</h3>
    {description && <p className="text-xs text-muted-foreground">{description}</p>}
  </div>
);

export const ContactInfoFields: React.FC<{
  value: InfoForm;
  disabled: boolean;
  onChange: (v: InfoForm) => void;
}> = ({ value, disabled, onChange }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <Field label="رقم الهاتف" hint="يظهر زرّا اتصال وواتساب. اتركه فارغاً لإخفائه.">
      {(id) => (
        <Input
          id={id}
          dir="ltr"
          inputMode="tel"
          disabled={disabled}
          value={value.phone}
          placeholder="+963 9XX XXX XXX"
          onChange={(e) => onChange({ ...value, phone: toLatinDigits(e.target.value) })}
          className={LTR_INPUT}
        />
      )}
    </Field>
    <Field label="البريد الإلكتروني" hint="اتركه فارغاً لإخفائه.">
      {(id) => (
        <Input
          id={id}
          type="email"
          dir="ltr"
          disabled={disabled}
          value={value.email}
          placeholder="support@example.com"
          onChange={(e) => onChange({ ...value, email: e.target.value })}
          className={LTR_INPUT}
        />
      )}
    </Field>
  </div>
);

export const SupportContactFields: React.FC<{
  value: SupportForm;
  disabled: boolean;
  onChange: (v: SupportForm) => void;
}> = ({ value, disabled, onChange }) => {
  const isPhone = value.type === "whatsapp" || value.type === "phone";

  const setType = (v: string) => {
    if (v === NONE) return onChange({ type: "", value: value.value });
    const type = v as SupportContactType;
    const prefix = type === "form" ? "https://" : "+963";
    onChange({ type, value: value.value.startsWith(prefix) ? value.value : prefix });
  };

  const target = value.type && value.value.trim() ? supportTarget(value.type, value.value.trim()) : null;

  return (
    <div className="space-y-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="عند الضغط على الزر">
          {(id) => (
            <Select value={value.type || NONE} onValueChange={setType} disabled={disabled}>
              <SelectTrigger id={id} className="h-10 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>غير مضبوط (الزر مخفي)</SelectItem>
                {(Object.keys(SUPPORT_CONTACT_TYPE_LABELS) as SupportContactType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {SUPPORT_CONTACT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        {value.type && (
          <Field label={isPhone ? "الرقم" : "رابط النموذج"}>
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                inputMode={isPhone ? "tel" : "url"}
                disabled={disabled}
                value={value.value}
                placeholder={isPhone ? "+963 9XX XXX XXX" : "https://"}
                onChange={(e) =>
                  onChange({ ...value, value: isPhone ? toLatinDigits(e.target.value) : e.target.value })
                }
                className={LTR_INPUT}
              />
            )}
          </Field>
        )}
      </div>
      {target && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>سيفتح التطبيق:</span>
          <span dir="ltr" className="font-mono text-foreground break-all">
            {target}
          </span>
        </p>
      )}
    </div>
  );
};

export const UrlField: React.FC<{
  label: string;
  hint?: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}> = ({ label, hint, value, disabled, onChange }) => (
  <Field label={label} hint={hint}>
    {(id) => (
      <Input
        id={id}
        dir="ltr"
        inputMode="url"
        disabled={disabled}
        value={value}
        placeholder="https://"
        onChange={(e) => onChange(e.target.value)}
        className={LTR_INPUT}
      />
    )}
  </Field>
);
