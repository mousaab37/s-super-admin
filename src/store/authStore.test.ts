import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";

const mocks = vi.hoisted(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  // The store registers its auth listener only in a browser.
  vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } });
  const auth = {
    emit: (_event: string, _session: unknown) => {},
    onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
      auth.emit = cb;
    }),
    getSession: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  };
  return { store, auth, rpc: vi.fn(), clear: vi.fn() };
});

vi.mock("../lib/supabase/client", () => ({
  supabase: {
    auth: mocks.auth,
    rpc: mocks.rpc,
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }) }),
  },
}));
vi.mock("../lib/env", () => ({ env: {} }));
vi.mock("../lib/queryClient", () => ({ queryClient: { clear: mocks.clear } }));

import { useAuthStore } from "./authStore";
import { isRecoveryPending, isRecoveryUrl, markRecovery } from "../lib/recovery";

const session = { access_token: "t", user: { id: "u1", email: "a@example.test" } } as unknown as Session;
const staff = { role: "super_admin", is_staff: true, is_active: true, permissions: [] };
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.store.clear();
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false, isLoadingSession: true });
  mocks.auth.getSession.mockResolvedValue({ data: { session }, error: null });
  mocks.auth.signInWithPassword.mockResolvedValue({ data: { user: session.user, session }, error: null });
  mocks.auth.signOut.mockImplementation(async () => {
    mocks.auth.emit("SIGNED_OUT", null);
    return { error: null };
  });
  mocks.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  mocks.rpc.mockResolvedValue({ data: staff, error: null });
});

describe("password recovery session", () => {
  it("is recognised only from a recovery link with tokens", () => {
    expect(isRecoveryUrl("http://x.test/reset-password#access_token=a&type=recovery")).toBe(true);
    expect(isRecoveryUrl("http://x.test/reset-password#error=access_denied&error_code=otp_expired")).toBe(false);
    expect(isRecoveryUrl("http://x.test/#access_token=a&type=signup")).toBe(false);
  });

  it.each(["SIGNED_IN", "PASSWORD_RECOVERY"])("never enters the panel on %s", async (event) => {
    markRecovery();
    mocks.auth.emit(event, session);
    await flush();
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: false, isLoadingSession: false });
    expect(mocks.auth.signOut).not.toHaveBeenCalled();
  });

  it("never enters the panel on the first session check", async () => {
    markRecovery();
    await useAuthStore.getState().checkSession();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it("is dropped by SIGNED_OUT, with the query cache", () => {
    markRecovery();
    mocks.auth.emit("SIGNED_OUT", null);
    expect(isRecoveryPending()).toBe(false);
    expect(mocks.clear).toHaveBeenCalled();
  });

  it("is signed out before a password login", async () => {
    markRecovery();
    const result = await useAuthStore.getState().login("a@example.test", "test-value");
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(result.success).toBe(true);
    expect(isRecoveryPending()).toBe(false);
  });

  it("is requested with a link to the reset page", async () => {
    await useAuthStore.getState().resetPassword(" a@example.test ");
    expect(mocks.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@example.test", {
      redirectTo: "http://localhost:3000/reset-password",
    });
  });
});

describe("login and logout", () => {
  it("sends the password exactly as typed", async () => {
    await useAuthStore.getState().login(" a@example.test ", " spaced ");
    expect(mocks.auth.signInWithPassword).toHaveBeenCalledWith({ email: "a@example.test", password: " spaced " });
  });

  it("clears the query cache even when no SIGNED_OUT arrives", async () => {
    mocks.auth.signOut.mockResolvedValue({ error: new Error("offline") });
    await useAuthStore.getState().logout();
    expect(mocks.clear).toHaveBeenCalled();
  });
});
