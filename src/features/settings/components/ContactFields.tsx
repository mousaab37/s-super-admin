import React from "react";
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
  { field: "supportContactCustomer", label: "الزبون" },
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

/** ما سيفتحه التطبيق عند الضغط على زر الدعم */
export const supportTarget = (type: SupportContactType, value: string) =>
  type === "whatsapp" ? `https://wa.me/${value.replace(/^\+/, "")}` : type === "phone" ? `tel:${value}` : value;

const NONE = "none";

export const ContactInfoRow: React.FC<{
  label: string;
  value: InfoForm;
  disabled: boolean;
  onChange: (v: InfoForm) => void;
}> = ({ label, value, disabled, onChange }) => (
  <div className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-2xl">
    <Label className="text-xs sm:w-20 shrink-0">{label}</Label>
    <Input
      dir="ltr"
      aria-label={`${label} — الرقم`}
      disabled={disabled}
      value={value.phone}
      placeholder="+963…"
      onChange={(e) => onChange({ ...value, phone: toLatinDigits(e.target.value) })}
      className="font-mono text-xs"
    />
    <Input
      type="email"
      dir="ltr"
      aria-label={`${label} — البريد`}
      disabled={disabled}
      value={value.email}
      placeholder="support@example.com"
      onChange={(e) => onChange({ ...value, email: e.target.value })}
      className="font-mono text-xs"
    />
  </div>
);

export const SupportContactRow: React.FC<{
  label: string;
  value: SupportForm;
  disabled: boolean;
  onChange: (v: SupportForm) => void;
}> = ({ label, value, disabled, onChange }) => {
  const isPhone = value.type === "whatsapp" || value.type === "phone";

  const setType = (v: string) => {
    if (v === NONE) return onChange({ type: "", value: value.value });
    const type = v as SupportContactType;
    const prefix = type === "form" ? "https://" : "+963";
    onChange({ type, value: value.value.startsWith(prefix) ? value.value : prefix });
  };

  return (
    <div className="space-y-1 max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <Label className="text-xs sm:w-20 shrink-0">تطبيق {label}</Label>
        <div className="sm:w-44 shrink-0">
          <Select value={value.type || NONE} onValueChange={setType} disabled={disabled}>
            <SelectTrigger className="text-xs" aria-label={`زر الدعم — تطبيق ${label}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>غير مضبوط</SelectItem>
              {(Object.keys(SUPPORT_CONTACT_TYPE_LABELS) as SupportContactType[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {SUPPORT_CONTACT_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {value.type && (
          <Input
            dir="ltr"
            aria-label={`قيمة زر الدعم — تطبيق ${label}`}
            disabled={disabled}
            value={value.value}
            placeholder={isPhone ? "+963…" : "https://"}
            onChange={(e) =>
              onChange({ ...value, value: isPhone ? toLatinDigits(e.target.value) : e.target.value })
            }
            className="font-mono text-xs"
          />
        )}
      </div>
      {value.type && value.value.trim() && (
        <p className="text-[11px] text-muted-foreground">
          يفتح:{" "}
          <span dir="ltr" className="font-mono break-all">
            {supportTarget(value.type, value.value.trim())}
          </span>
        </p>
      )}
    </div>
  );
};
