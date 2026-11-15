/**
 * Spatial unit conversions for Design Studio.
 * Canonical scene storage is strictly in millimetres (mm).
 * Three.js world space renders in metres (1 unit = 1 metre = 1000 mm).
 */

export const MM_TO_METERS = 0.001;
export const METERS_TO_MM = 1000;

export function mmToMeters(mm: number): number {
  return mm * MM_TO_METERS;
}

export function metersToMm(meters: number): number {
  return Math.round(meters * METERS_TO_MM);
}

export function snapMm(valueMm: number, stepMm: number): number {
  if (!stepMm || stepMm <= 0) return Math.round(valueMm);
  return Math.round(valueMm / stepMm) * stepMm;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatMm(mm: number): string {
  return `${Math.round(mm)} mm`;
}

export function formatFeetInches(mm: number): string {
  const totalInches = mm / 25.4;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  if (inches === 12) return `${feet + 1}' 0"`;
  return `${feet}' ${inches}"`;
}

export function mmSqToSqFt(widthMm: number, heightMm: number): number {
  const sqMm = Math.max(0, widthMm) * Math.max(0, heightMm);
  return sqMm / 92903.04;
}
