export const refusalKeys = {
  all: ["refusal-customers"] as const,
  list: () => [...refusalKeys.all, "list"] as const,
};
