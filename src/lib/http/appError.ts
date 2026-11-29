export interface AppErrorPayload {
  message: string;
  code?: string;
  status?: number;
  details?: unknown;
}

export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(payload: AppErrorPayload) {
    super(payload.message);
    this.name = "AppError";
    this.code = payload.code || "UNKNOWN_ERROR";
    this.status = payload.status || 500;
    this.details = payload.details;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static fromUnknown(err: unknown): AppError {
    if (err instanceof AppError) {
      return err;
    }

    if (err && typeof err === "object") {
      const e = err as Record<string, unknown>;
      const status = typeof e.status === "number" ? e.status : 500;
      const code = typeof e.code === "string" ? e.code : "HTTP_ERROR";
      const message =
        typeof e.message === "string"
          ? e.message
          : typeof e.error === "string"
          ? e.error
          : "حدث خطأ غير متوقع أثناء معالجة الطلب.";
      return new AppError({ message, code, status, details: e });
    }

    return new AppError({
      message: typeof err === "string" ? err : "حدث خطأ غير متوقع.",
      code: "UNKNOWN_ERROR",
      status: 500,
    });
  }
}
