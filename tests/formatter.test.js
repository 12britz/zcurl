import { describe, it, expect } from 'vitest';
import { formatTiming } from '../src/formatter.js';

describe('formatter', () => {
  describe('formatTiming', () => {
    it('should return empty string for no timing', () => {
      expect(formatTiming(null)).toBe('');
      expect(formatTiming(undefined)).toBe('');
    });

    it('should include box drawing chars', () => {
      const result = formatTiming({ ttfb: 100, download: 50, total: 200 });
      expect(result).toContain('┌');
      expect(result).toContain('└');
      expect(result).toContain('TIMING');
    });

    it('should show timing phases with bars', () => {
      const result = formatTiming({ ttfb: 100, download: 50, total: 200 });
      expect(result).toContain('TTFB');
      expect(result).toContain('DL');
      expect(result).toContain('Total');
    });

    it('should handle zero values gracefully', () => {
      const result = formatTiming({ ttfb: 0, download: 0, total: 0 });
      expect(result).toBeTruthy();
    });
  });
});
