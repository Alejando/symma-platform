import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/** Mirrors the mobile player defaults, which apply when a threshold is null. */
export const DEFAULT_ENGAGE_THRESHOLD = 1.0;
export const DEFAULT_RELEASE_THRESHOLD = 0.75;

/** The mobile score is capped at 1.0, so a higher engage threshold could never be reached. */
export const ENGAGE_THRESHOLD_RANGE = { min: 0.5, max: 1.0 } as const;
export const RELEASE_THRESHOLD_RANGE = { min: 0.1, max: 0.95 } as const;

export interface RoutineItemThresholds {
  engageThreshold?: number | null;
  releaseThreshold?: number | null;
}

export function releasesBelowEngage({
  engageThreshold,
  releaseThreshold,
}: RoutineItemThresholds): boolean {
  return (
    (releaseThreshold ?? DEFAULT_RELEASE_THRESHOLD) <
    (engageThreshold ?? DEFAULT_ENGAGE_THRESHOLD)
  );
}

/**
 * Reported once per item: on releaseThreshold when it is sent, otherwise on
 * engageThreshold, which is then compared with the default release threshold.
 */
export function ReleasesBelowEngage(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: keyof RoutineItemThresholds) {
    registerDecorator({
      name: 'releasesBelowEngage',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(_value: unknown, args: ValidationArguments) {
          const item = args.object as RoutineItemThresholds;
          const reportedOnRelease = item.releaseThreshold != null;
          if (propertyName === 'engageThreshold' && reportedOnRelease) {
            return true;
          }
          return releasesBelowEngage(item);
        },
        defaultMessage() {
          return 'releaseThreshold must be lower than engageThreshold';
        },
      },
    });
  };
}
