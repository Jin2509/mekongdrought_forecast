/** Outcome of a yes/no drought warning against the observed SPEI-3 (contingency table of POD and FAR). */
export enum WarningOutcome {
  Hit = "hit",
  Miss = "miss",
  FalseAlarm = "false-alarm",
  CorrectNegative = "correct-negative",
}
