import { describe, expect, it } from "vitest";
import { buildRestaurantUpdates } from "./restaurantUpdates";
import type { RestaurantFormData } from "./schemas/restaurantSchemas";

const original = { phone: "+963933000000", logoUrl: "old.png", thumbnailUrl: "old.png" };

const data: RestaurantFormData = {
  restaurantName: "مطعم",
  restaurantDescription: "",
  categoryId: "",
  address: "دير الزور",
  latitude: 35.3,
  longitude: 40.1,
  phone: "+963933000000",
  preparationTimeMinutes: 25,
  minimumOrder: 0,
  commissionRate: 0,
  logoUrl: "old.png",
  isOpen: true,
  isActive: true,
  isFeatured: true,
  isFamiliarBrand: false,
  priceMatches: true,
  pickupEnabled: true,
};

const build = (over: Partial<Parameters<typeof buildRestaurantUpdates>[0]> = {}) =>
  buildRestaurantUpdates({ original, data, dirty: {}, canEditRestaurant: true, ...over });

describe("buildRestaurantUpdates", () => {
  it("sends nothing when nothing changed", () => {
    expect(build()).toEqual({});
  });

  it("sends only the name when only the name changed", () => {
    expect(build({ dirty: { restaurantName: true } })).toEqual({ restaurantName: "مطعم" });
  });

  it("never sends the commission", () => {
    expect(build({ dirty: { commissionRate: true } })).toEqual({});
  });

  it("sends a zero minimum order", () => {
    expect(build({ dirty: { minimumOrder: true } })).toEqual({ minimumOrder: 0 });
  });

  it("leaves an empty category untouched", () => {
    expect(build({ dirty: { categoryId: true } })).toEqual({});
  });

  it("sends latitude and longitude together", () => {
    expect(build({ dirty: { latitude: true } })).toEqual({ latitude: 35.3, longitude: 40.1 });
  });

  it("sends the phone only when it differs from the saved one", () => {
    expect(build({ data: { ...data, phone: "+963944000000" } })).toEqual({ phone: "+963944000000" });
  });

  it("sends the home-screen flags only with restaurants.edit", () => {
    expect(build({ dirty: { isFeatured: true } })).toEqual({ isFeatured: true });
    expect(build({ dirty: { isFeatured: true }, canEditRestaurant: false })).toEqual({});
  });

  it("sends pickup only when changed, and only with restaurants.edit", () => {
    const off = { ...data, pickupEnabled: false };
    expect(build({ data: off })).toEqual({});
    expect(build({ data: off, dirty: { pickupEnabled: true } })).toEqual({ pickupEnabled: false });
    expect(build({ data: off, dirty: { pickupEnabled: true }, canEditRestaurant: false })).toEqual({});
  });

  it("moves a thumbnail that mirrors the logo with an uploaded logo", () => {
    expect(build({ uploadedLogoUrl: "new.png" })).toEqual({ logoUrl: "new.png", thumbnailUrl: "new.png" });
  });

  it("fills an empty thumbnail from a changed logo link", () => {
    const res = build({ original: { phone: original.phone }, data: { ...data, logoUrl: "new.png" } });
    expect(res).toEqual({ logoUrl: "new.png", thumbnailUrl: "new.png" });
  });

  it("keeps a separate thumbnail", () => {
    const res = build({ original: { ...original, thumbnailUrl: "cover.png" }, uploadedLogoUrl: "new.png" });
    expect(res).toEqual({ logoUrl: "new.png" });
  });

  it("does not send a thumbnail while the logo is unchanged", () => {
    expect(build({ original: { ...original, thumbnailUrl: undefined } })).toEqual({});
  });
});
