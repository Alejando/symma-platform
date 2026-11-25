import { describe, expect, it } from 'vitest';
import { fractionToPercent, validateThresholds } from './routine-thresholds';

describe('validateThresholds', () => {
  it('treats empty inputs as the app defaults', () => {
    expect(validateThresholds({ engagePercent: '', releasePercent: ' ' })).toEqual({
      success: true,
      thresholds: { engageThreshold: null, releaseThreshold: null },
    });
  });

  it('converts percentages into fractions of the calibrated target', () => {
    expect(validateThresholds({ engagePercent: '90', releasePercent: '67,5' })).toEqual({
      success: true,
      thresholds: { engageThreshold: 0.9, releaseThreshold: 0.675 },
    });
  });

  it.each([
    ['49', 'engagePercent', 'engageThresholdRange'],
    ['101', 'engagePercent', 'engageThresholdRange'],
    ['abc', 'engagePercent', 'engageThresholdRange'],
  ])('rejects an engage threshold of %s %%', (engagePercent, field, message) => {
    expect(validateThresholds({ engagePercent, releasePercent: '' })).toEqual({
      success: false,
      errors: { [field]: message },
    });
  });

  it.each(['9', '96'])('rejects a release threshold of %s %%', (releasePercent) => {
    expect(validateThresholds({ engagePercent: '100', releasePercent })).toEqual({
      success: false,
      errors: { releasePercent: 'releaseThresholdRange' },
    });
  });

  it('requires the release threshold to stay below the engage threshold', () => {
    expect(validateThresholds({ engagePercent: '80', releasePercent: '80' })).toEqual({
      success: false,
      errors: { releasePercent: 'releaseBelowEngage' },
    });
  });

  it('compares a single threshold against the default of the other', () => {
    expect(validateThresholds({ engagePercent: '55', releasePercent: '' }).success).toBe(false);
    expect(validateThresholds({ engagePercent: '60', releasePercent: '' }).success).toBe(false);
    expect(validateThresholds({ engagePercent: '61', releasePercent: '' }).success).toBe(true);
    expect(validateThresholds({ engagePercent: '', releasePercent: '80' }).success).toBe(false);
    expect(validateThresholds({ engagePercent: '', releasePercent: '79' }).success).toBe(true);
  });
});

describe('fractionToPercent', () => {
  it('shows stored fractions as percentages and the default as empty', () => {
    expect(fractionToPercent(0.85)).toBe('85');
    expect(fractionToPercent(0.825)).toBe('82.5');
    expect(fractionToPercent(null)).toBe('');
  });
});
