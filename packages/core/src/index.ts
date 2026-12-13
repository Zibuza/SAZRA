// Public surface of the Sazra domain engine. Pure TypeScript, no React, no network.
// Modules are added per ticket (money, units, pricing, planner, ...). For the S1.1
// scaffold this exposes only a version marker so the package builds and tests run.

export const CORE_VERSION = "0.0.0";

export * from "./request";
export { searchIngredients, normalize, georgianToLatin } from "./text";
export type { IngredientAlias } from "./types";
export { validateSchedule, longestCookingGap } from "./planner/schedule-validation";
export type {
  ScheduleInput,
  ScheduleValidation,
  ScheduleError,
  ScheduleWarning,
} from "./planner/schedule-validation";
export * from "./nutrition/compute";
export * from "./nutrition/bands";
