import { describe, expect, it } from 'vitest';
import { hrefWithParams, pageParam } from './search-params';

describe('pageParam', () => {
  it.each([
    [undefined, 1],
    ['3', 3],
    [['2', '5'], 2],
    ['0', 1],
    ['-4', 1],
    ['abc', 1],
  ])('reads %j as page %i', (value, expected) => {
    expect(pageParam(value)).toBe(expected);
  });
});

describe('hrefWithParams', () => {
  it('keeps the other parameters and replaces the changed ones', () => {
    expect(hrefWithParams('/dashboard/patients', { search: 'ana', page: '2' }, { page: 3 })).toBe(
      '/dashboard/patients?search=ana&page=3',
    );
  });

  it('drops parameters set to null or empty', () => {
    expect(hrefWithParams('/dashboard/patients', { search: 'ana', action: 'new' }, { action: null, search: '' })).toBe(
      '/dashboard/patients',
    );
  });
});
