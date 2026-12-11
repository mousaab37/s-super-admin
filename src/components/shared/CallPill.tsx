import { Phone } from "lucide-react";

export function CallPill({ phone }: { phone: string }) {
  return (
    <a
      href={`tel:${phone}`}
      className="inline-flex h-7 items-center gap-1 rounded-full bg-success-soft px-2.5 text-xs font-semibold text-success-strong"
    >
      <Phone size={14} />
      اتصال
    </a>
  );
}
