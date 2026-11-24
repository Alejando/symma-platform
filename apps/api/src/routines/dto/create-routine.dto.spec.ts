import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoutineItemDto } from './create-routine.dto';
import { UpdateRoutineItemDto } from './update-routine.dto';

describe('Routine item thresholds validation', () => {
  const baseItem = {
    exerciseId: 'exercise-1',
    sets: 3,
    repsPerSet: 10,
    targetHoldSeconds: 0,
  };

  const failedConstraints = async (
    thresholds: Record<string, unknown>,
    dto: typeof CreateRoutineItemDto = CreateRoutineItemDto,
  ) => {
    const errors = await validate(
      plainToInstance(dto, { ...baseItem, ...thresholds }),
    );
    return errors.flatMap((error) =>
      Object.keys(error.constraints ?? {}).map(
        (constraint) => `${error.property}:${constraint}`,
      ),
    );
  };

  it.each([
    ['omitted', {}],
    ['null', { engageThreshold: null, releaseThreshold: null }],
    ['ordered', { engageThreshold: 0.9, releaseThreshold: 0.7 }],
    ['only engage, above the default release', { engageThreshold: 0.8 }],
    ['only release, below the default engage', { releaseThreshold: 0.9 }],
    ['the range limits', { engageThreshold: 1.0, releaseThreshold: 0.95 }],
  ])('accepts thresholds %s', async (_case, thresholds) => {
    expect(await failedConstraints(thresholds)).toEqual([]);
  });

  it.each([
    ['engage below 0.5', { engageThreshold: 0.49 }, 'engageThreshold:min'],
    ['engage above 1.0', { engageThreshold: 1.01 }, 'engageThreshold:max'],
    ['release below 0.1', { releaseThreshold: 0.09 }, 'releaseThreshold:min'],
    [
      'release above 0.95',
      { engageThreshold: 1.0, releaseThreshold: 0.96 },
      'releaseThreshold:max',
    ],
    [
      'a non-numeric engage',
      { engageThreshold: 'high' },
      'engageThreshold:isNumber',
    ],
  ])('rejects %s', async (_case, thresholds, expected) => {
    expect(await failedConstraints(thresholds)).toContain(expected);
  });

  it.each([
    ['equal to engage', { engageThreshold: 0.8, releaseThreshold: 0.8 }],
    ['above engage', { engageThreshold: 0.6, releaseThreshold: 0.9 }],
  ])(
    'rejects a release threshold %s, once, on releaseThreshold',
    async (_case, thresholds) => {
      expect(await failedConstraints(thresholds)).toEqual([
        'releaseThreshold:releasesBelowEngage',
      ]);
    },
  );

  it('rejects an engage threshold at or below the default release', async () => {
    expect(await failedConstraints({ engageThreshold: 0.75 })).toEqual([
      'engageThreshold:releasesBelowEngage',
    ]);
  });

  it('applies the same rules to items of a routine update', async () => {
    expect(
      await failedConstraints(
        { engageThreshold: 0.9, releaseThreshold: 0.95 },
        UpdateRoutineItemDto,
      ),
    ).toEqual(['releaseThreshold:releasesBelowEngage']);
  });
});
