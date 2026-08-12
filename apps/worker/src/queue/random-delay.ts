export const MIN_DISPATCH_DELAY_MS = 15_000;
export const MAX_DISPATCH_DELAY_MS = 45_000;

export function randomDispatchDelayMs(
  minMs = MIN_DISPATCH_DELAY_MS,
  maxMs = MAX_DISPATCH_DELAY_MS,
): number {
  return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
}
