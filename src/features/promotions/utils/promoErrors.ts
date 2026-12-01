export const RLS_MESSAGE = "ليست لديك صلاحية لهذه العملية.";

/** رفض صلاحيات من القاعدة (RLS أو trigger بـ 42501) */
export function isRlsError(err: { code?: string; message?: string } | null | undefined): boolean {
  return err?.code === "42501" || Boolean(err?.message?.includes("row-level security"));
}
