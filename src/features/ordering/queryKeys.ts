export const orderingKeys = {
  all: ["ordering"] as const,
  status: () => [...orderingKeys.all, "status"] as const,
  settings: () => [...orderingKeys.all, "settings"] as const,
  exceptions: () => [...orderingKeys.all, "exceptions"] as const,
};
