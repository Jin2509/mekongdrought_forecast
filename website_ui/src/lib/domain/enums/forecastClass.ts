/** The three classes predicted by the drought model; values match the `probs` keys of the forecast API. */
export enum ForecastClass {
  Drought = "drought",
  Normal = "normal",
  Wet = "wet",
}
