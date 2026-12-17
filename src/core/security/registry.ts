import { assetRules } from "./rules/assets";
import { authorizationRules } from "./rules/authorization";
import { contextRules } from "./rules/context";
import { coverageRules } from "./rules/coverage";
export const securityRules = Object.freeze(
  [
    ...assetRules,
    ...authorizationRules,
    ...contextRules,
    ...coverageRules,
  ].sort((a, b) => a.id.localeCompare(b.id)),
);
