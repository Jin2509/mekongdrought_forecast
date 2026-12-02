import type { Horizon } from "./types";

export const HORIZONS: readonly Horizon[] = [1, 2, 3];

/**
 * One fixed hue per lead time, used wherever horizons share a chart. Checked with the dataviz palette validator
 * (lightness band, chroma floor, colour-vision-deficiency separation, contrast on white): all pass.
 */
export const HORIZON_COLORS: Readonly<Record<Horizon, string>> = {
  1: "#2a6fdb",
  2: "#e0662a",
  3: "#1f9e78",
};

/** Out-of-fold (CV) bars: a light tint of the brand colour used for the test bars. */
export const OOF_COLOR = "#7fb6bd";

/** Baseline bars: recessive greys so the chosen model carries the colour. */
export const PERSISTENCE_COLOR = "#8d98a3";
export const CLIMATOLOGY_COLOR = "#c9ced4";

/** The two grid-search values of the neural-network weight w, each with its own hue. */
export const FFNN_WEIGHT_COLORS: Readonly<Record<string, string>> = {
  "0": "#2a6fdb",
  "0.5": "#e0662a",
};

/** Bars of the forward period (issue months after the test split). */
export const FORWARD_COLOR = "#e0662a";

/** Historical salinity years (2016, 2020) in the SRI check; other years use the brand colour. */
export const SRI_EVENT_COLOR = "#e0662a";
