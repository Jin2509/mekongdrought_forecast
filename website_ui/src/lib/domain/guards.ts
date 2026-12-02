import { ActionPriority, BoundaryLevel, MapLayer, SalinityLevel } from "./enums";

/** Narrows an untrusted value (URL parameter, JSON field) to a `MapLayer`. */
export function isMapLayer(value: unknown): value is MapLayer {
  return Object.values(MapLayer).includes(value as MapLayer);
}

/** Narrows an untrusted value to a `BoundaryLevel`. */
export function isBoundaryLevel(value: unknown): value is BoundaryLevel {
  return Object.values(BoundaryLevel).includes(value as BoundaryLevel);
}

/** Narrows an untrusted value to a `SalinityLevel`. */
export function isSalinityLevel(value: unknown): value is SalinityLevel {
  return Object.values(SalinityLevel).includes(value as SalinityLevel);
}

const PRIORITY_BY_RANK: Readonly<Record<1 | 2 | 3, ActionPriority>> = {
  1: ActionPriority.Urgent,
  2: ActionPriority.Recommended,
  3: ActionPriority.Monitor,
};

/** Maps the numeric `priority` of the recommendations API (1 = most urgent) to an `ActionPriority`. */
export function actionPriorityOf(rank: 1 | 2 | 3): ActionPriority {
  return PRIORITY_BY_RANK[rank];
}
