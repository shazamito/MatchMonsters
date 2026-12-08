/** Convert a deadline to whole seconds without expiring before the last partial second. */
export function actionSecondsRemaining(deadline: number, now: number, turnSeconds: number): number {
  return Math.max(0, Math.min(turnSeconds, Math.ceil((deadline - now) / 1000)));
}
