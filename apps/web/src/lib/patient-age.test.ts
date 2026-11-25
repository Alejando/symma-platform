import { afterEach, describe, expect, it, vi } from 'vitest';
import { ageInYears } from './patient-age';

describe('ageInYears', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the birthday itself as a completed year', () => {
    expect(ageInYears('1990-05-01', '2026-05-01')).toBe(36);
  });

  it('does not count the year before the birthday', () => {
    expect(ageInYears('1990-05-01', '2026-04-30')).toBe(35);
  });

  it('waits for the birthday in Mexico City even when it has already started in UTC', () => {
    vi.useFakeTimers({ now: new Date('2026-05-01T02:30:00Z') });

    expect(ageInYears('1990-05-01')).toBe(35);
  });
});
