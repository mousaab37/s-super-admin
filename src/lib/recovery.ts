// A recovery link yields a real session, so this marks it as one that may only set a new password.
// localStorage, not sessionStorage: the session is shared by every tab and survives reloads.
const KEY = "sombs:password-recovery";

export function isRecoveryUrl(href: string): boolean {
  const params = new URLSearchParams(new URL(href).hash.slice(1));
  return params.get("type") === "recovery" && params.has("access_token");
}

export const isRecoveryPending = () => localStorage.getItem(KEY) !== null;
export const markRecovery = () => localStorage.setItem(KEY, "1");
export const clearRecovery = () => localStorage.removeItem(KEY);
