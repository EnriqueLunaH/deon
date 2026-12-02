export const ledRatedMa = 20;

// Perceived brightness in [0, 1]. Square root approximates the eye's response;
// it is 0 at 0 mA, 1 at the rated current and clamped above it.
export function ledBrightness(milliamps: number, ratedMa = ledRatedMa): number {
  if (!(milliamps > 0) || !(ratedMa > 0)) return 0;
  return Math.min(1, Math.sqrt(milliamps / ratedMa));
}

// A powered circuit with no LED current draws the LED at this alpha, so
// "powered but idle" looks different from "unpowered".
export const standbyGlow = { alpha: 0.18, blur: 3 } as const;
