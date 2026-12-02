/** Server functions raise a code (e.g. `REASON_REQUIRED`) inside the error message. */
export type RpcErrorMessages = ReadonlyArray<readonly [code: string, message: string]>;

export const DEFAULT_RPC_ERROR = "تعذّر تنفيذ العملية، حاول مرة أخرى";

/** Codes every admin RPC can raise. Feature lists put their own (more specific) entries first. */
export const COMMON_RPC_ERROR_MESSAGES: RpcErrorMessages = [
  ["FORBIDDEN", "هذه العملية للإدارة فقط"],
  ["REASON_REQUIRED", "اكتب السبب (3 أحرف على الأقل)"],
];

/** Maps a server error to an Error with the Arabic message of the first matching code. */
export function mapRpcError(error: unknown, messages: RpcErrorMessages, fallback: string = DEFAULT_RPC_ERROR): Error {
  const message = String((error as { message?: unknown } | null)?.message ?? "");
  const known = messages.find(([code]) => message.includes(code));
  return new Error(known ? known[1] : fallback);
}
