import { beforeEach, describe, expect, it, vi } from "vitest";
import { updatePlatformSettings } from "./platformSettingsApi";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase/client", () => ({ supabase: { rpc } }));

describe("updatePlatformSettings", () => {
  beforeEach(() => rpc.mockReset().mockResolvedValue({ error: null }));

  it("sends one rpc call with app_settings keys", async () => {
    await updatePlatformSettings({
      driverHeartbeatIntervalSeconds: 60,
      driverLocationStaleSeconds: 180,
      promoMaxDiscountAmount: null,
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("admin_update_settings", {
      p_changes: {
        driver_heartbeat_interval_seconds: 60,
        driver_location_stale_seconds: 180,
        promo_max_discount_amount: null,
      },
    });
  });

  it("throws the Arabic message, matching the combination code before its prefix", async () => {
    rpc.mockResolvedValue({ error: { code: "23514", message: "INVALID_DISPATCH_SETTING_COMBINATION" } });
    await expect(updatePlatformSettings({ driverRingWidthM: 500 })).rejects.toThrow("القيم لا تتوافق");
  });
});
