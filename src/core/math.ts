/**
 * Pure integer math helpers for mirror-curve calculations.
 */

/**
 * Greatest common divisor of two positive integers via Euclid's algorithm.
 */
export function gcd(a: number, b: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) {
    throw new RangeError(`gcd expects positive integers, received (${a}, ${b}).`);
  }
  let x = a;
  let y = b;
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
