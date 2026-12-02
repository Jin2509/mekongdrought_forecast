import type { Forecast, ForecastHorizon } from "@/lib/api/types";
import { ForecastClass, WarningOutcome } from "@/lib/domain/enums";
import { FORECAST_CLASS_BY_INDEX, forecastClassOf } from "@/lib/domain/scales";
import { mean } from "@/lib/utils/math";
import { WARNING_HORIZONS } from "../constants";

/** One forecast month of one station set against the SPEI-3 that was later observed for that month. */
export interface HorizonCheck {
  h: number;
  target: string;
  q50: number;
  q10: number;
  q90: number;
  pDrought: number;
  /** Whether the model issued a drought warning; undefined at lead times without a warning (see WARNING_HORIZONS). */
  isWarned?: boolean;
  observed?: number;
  isObservedDrought?: boolean;
  /** Forecast median minus observed SPEI-3; negative means the forecast was drier than reality. */
  error?: number;
  isInInterval?: boolean;
  outcome?: WarningOutcome;
}

function outcomeOf(isWarned: boolean, isDrought: boolean): WarningOutcome {
  if (isWarned) return isDrought ? WarningOutcome.Hit : WarningOutcome.FalseAlarm;
  return isDrought ? WarningOutcome.Miss : WarningOutcome.CorrectNegative;
}

/**
 * Compares a forecast month with its observation. A warning is the model's drought decision (`cls` = drought,
 * with the decision bias applied), so hits and false alarms add up to the POD and FAR of the test report.
 * A month is a drought when the observed SPEI-3 is at or below -1.
 */
export function checkHorizon(horizon: ForecastHorizon): HorizonCheck {
  const isWarned = WARNING_HORIZONS.includes(horizon.h)
    ? FORECAST_CLASS_BY_INDEX[horizon.cls] === ForecastClass.Drought
    : undefined;
  const base = {
    h: horizon.h, target: horizon.target, q50: horizon.q50, q10: horizon.q10, q90: horizon.q90,
    pDrought: horizon.probs.drought, isWarned,
  };
  if (horizon.observed === null) return base;
  const isObservedDrought = forecastClassOf(horizon.observed) === ForecastClass.Drought;
  return {
    ...base,
    observed: horizon.observed,
    isObservedDrought,
    error: horizon.q50 - horizon.observed,
    isInInterval: horizon.q10 <= horizon.observed && horizon.observed <= horizon.q90,
    outcome: isWarned === undefined ? undefined : outcomeOf(isWarned, isObservedDrought),
  };
}

/** Contingency counts of the drought warning over a set of stations. */
export interface WarningTally {
  droughts: number;
  hits: number;
  warnings: number;
  falseAlarms: number;
}

export interface RegionCheck {
  target: string;
  /** Stations whose target month has an observed SPEI-3. */
  checked: number;
  inInterval: number;
  /** Mean absolute difference between forecast median and observed SPEI-3, in SPEI units. */
  meanAbsoluteError: number;
  /** Undefined at lead times without a warning. */
  warning?: WarningTally;
}

/** Verification of every station for lead time `h`; undefined when no target month has been observed yet. */
export function checkRegion(forecasts: Record<string, Forecast>, h: number): RegionCheck | undefined {
  const checks = Object.values(forecasts).flatMap((f) => {
    const horizon = f.horizons.find((x) => x.h === h);
    return horizon ? [checkHorizon(horizon)] : [];
  });
  const observed = checks.filter((c) => c.error !== undefined);
  if (!observed.length) return undefined;
  const count = (outcome: WarningOutcome) => observed.filter((c) => c.outcome === outcome).length;
  return {
    target: observed[0].target,
    checked: observed.length,
    inInterval: observed.filter((c) => c.isInInterval).length,
    meanAbsoluteError: mean(observed.map((c) => Math.abs(c.error ?? 0))) ?? 0,
    warning: WARNING_HORIZONS.includes(h)
      ? {
        droughts: count(WarningOutcome.Hit) + count(WarningOutcome.Miss),
        hits: count(WarningOutcome.Hit),
        warnings: count(WarningOutcome.Hit) + count(WarningOutcome.FalseAlarm),
        falseAlarms: count(WarningOutcome.FalseAlarm),
      }
      : undefined,
  };
}
