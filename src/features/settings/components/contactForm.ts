import { toLatinDigits } from "../../../lib/utils";
import {
  SUPPORT_CONTACT_TYPE_LABELS,
  type ContactChanges,
  type ContactInfo,
  type ContactSettings,
  type SocialLink,
  type SupportContact,
} from "../api/contactSettingsApi";
import {
  INFO_FIELDS,
  JOIN_FIELDS,
  SUPPORT_FIELDS,
  type InfoField,
  type InfoForm,
  type JoinField,
  type SupportField,
  type SupportForm,
} from "./ContactFields";

export interface FormState {
  info: Record<InfoField, InfoForm>;
  support: Record<SupportField, SupportForm>;
  join: Record<JoinField, string>;
  links: SocialLink[];
}

export type Values = Required<ContactChanges>;

const mapFields = <F extends string, T>(list: readonly { field: F }[], fn: (f: F) => T) =>
  Object.fromEntries(list.map(({ field }) => [field, fn(field)])) as Record<F, T>;

export const toForm = (s: ContactSettings): FormState => ({
  info: mapFields(INFO_FIELDS, (f) => ({ phone: s[f].phone ?? "", email: s[f].email ?? "" })),
  support: mapFields(SUPPORT_FIELDS, (f) => ({ type: s[f]?.type ?? "", value: s[f]?.value ?? "" })),
  join: mapFields(JOIN_FIELDS, (f) => s[f] ?? ""),
  links: s.socialLinks.map((l) => ({ ...l })),
});

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** القيم كما ستُحفظ: الفارغ null، والأرقام بأرقام لاتينية */
export const toValues = (f: FormState): Values => ({
  ...mapFields(INFO_FIELDS, (k) => ({
    phone: orNull(toLatinDigits(f.info[k].phone)),
    email: orNull(f.info[k].email),
  })),
  ...mapFields(SUPPORT_FIELDS, (k): SupportContact | null => {
    const { type, value } = f.support[k];
    if (!type) return null;
    return { type, value: type === "form" ? value.trim() : toLatinDigits(value).trim() };
  }),
  ...mapFields(JOIN_FIELDS, (k) => orNull(f.join[k])),
  socialLinks: f.links.map((l) => ({ platform: l.platform, url: l.url.trim() })),
});

const show = (v: string | null) => v ?? "—";
const supportLabel = (v: SupportContact | null) =>
  v ? `${SUPPORT_CONTACT_TYPE_LABELS[v.type]} ${v.value}` : "غير مضبوط";

/** أسطر «قبل ← بعد» مقروءة لكل حقل تغيّر (السوشيال لها عرض خاص) */
export const describeChanges = (saved: ContactSettings, changes: ContactChanges): string[] => {
  const lines: string[] = [];
  for (const { field, label } of INFO_FIELDS) {
    const next = changes[field] as ContactInfo | undefined;
    if (!next) continue;
    if (next.phone !== saved[field].phone) {
      lines.push(`${label} — الرقم: ${show(saved[field].phone)} ← ${show(next.phone)}`);
    }
    if (next.email !== saved[field].email) {
      lines.push(`${label} — البريد: ${show(saved[field].email)} ← ${show(next.email)}`);
    }
  }
  for (const { field, label } of SUPPORT_FIELDS) {
    if (field in changes) {
      lines.push(`زر الدعم (${label}): ${supportLabel(saved[field])} ← ${supportLabel(changes[field] ?? null)}`);
    }
  }
  for (const { field, label } of JOIN_FIELDS) {
    if (field in changes) lines.push(`${label}: ${show(saved[field])} ← ${show(changes[field] ?? null)}`);
  }
  return lines;
};
