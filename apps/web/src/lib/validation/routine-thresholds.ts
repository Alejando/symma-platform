import { z } from 'zod';

export const DEFAULT_ENGAGE_THRESHOLD = 1.0;
export const DEFAULT_RELEASE_THRESHOLD = 0.75;

const ENGAGE_RANGE = { min: 0.5, max: 1.0 };
const RELEASE_RANGE = { min: 0.1, max: 0.95 };

export interface ThresholdInputs {
  engagePercent: string;
  releasePercent: string;
}

export interface RoutineItemThresholds {
  engageThreshold: number | null;
  releaseThreshold: number | null;
}

function percentToFraction(percent: string): number | null {
  const trimmed = percent.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? Math.round(value * 10) / 1000 : Number.NaN;
}

export function fractionToPercent(fraction: number | null | undefined): string {
  return fraction === null || fraction === undefined ? '' : String(Math.round(fraction * 1000) / 10);
}

function withinRange(range: { min: number; max: number }) {
  return (fraction: number | null) => fraction === null || (fraction >= range.min && fraction <= range.max);
}

export const routineItemThresholdsSchema = z
  .object({
    engagePercent: z.string().transform(percentToFraction),
    releasePercent: z.string().transform(percentToFraction),
  })
  .refine(({ engagePercent }) => withinRange(ENGAGE_RANGE)(engagePercent), {
    message: 'engageThresholdRange',
    path: ['engagePercent'],
  })
  .refine(({ releasePercent }) => withinRange(RELEASE_RANGE)(releasePercent), {
    message: 'releaseThresholdRange',
    path: ['releasePercent'],
  })
  .refine(
    ({ engagePercent, releasePercent }) =>
      !withinRange(ENGAGE_RANGE)(engagePercent) ||
      !withinRange(RELEASE_RANGE)(releasePercent) ||
      (releasePercent ?? DEFAULT_RELEASE_THRESHOLD) < (engagePercent ?? DEFAULT_ENGAGE_THRESHOLD),
    { message: 'releaseBelowEngage', path: ['releasePercent'] },
  )
  .transform(
    ({ engagePercent, releasePercent }): RoutineItemThresholds => ({
      engageThreshold: engagePercent,
      releaseThreshold: releasePercent,
    }),
  );

export type ThresholdFieldErrors = Partial<Record<keyof ThresholdInputs, string>>;

export type ThresholdValidation =
  | { success: true; thresholds: RoutineItemThresholds }
  | { success: false; errors: ThresholdFieldErrors };

export function validateThresholds(inputs: ThresholdInputs): ThresholdValidation {
  const result = routineItemThresholdsSchema.safeParse(inputs);
  if (result.success) {
    return { success: true, thresholds: result.data };
  }
  const errors: ThresholdFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ThresholdInputs;
    errors[field] ??= issue.message;
  }
  return { success: false, errors };
}
