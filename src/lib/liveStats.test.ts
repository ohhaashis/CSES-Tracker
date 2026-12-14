import { describe, expect, it } from 'vitest';
import { formatCount } from './liveStats';

describe('formatCount', () => {
  it('keeps small numbers as-is', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(7)).toBe('7');
    expect(formatCount(999)).toBe('999');
  });
  it('abbreviates thousands and millions without overstating', () => {
    expect(formatCount(1000)).toBe('1k');
    expect(formatCount(1299)).toBe('1.2k');
    expect(formatCount(9999)).toBe('9.9k');
    expect(formatCount(12_345)).toBe('12k');
    expect(formatCount(999_999)).toBe('999k');
    expect(formatCount(1_290_000)).toBe('1.2M');
    expect(formatCount(25_000_000)).toBe('25M');
  });
});
