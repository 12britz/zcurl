import { describe, it, expect } from 'vitest';
import { getTheme } from '../src/theme.js';

describe('getTheme', () => {
  it('should return dark theme by default', () => {
    const theme = getTheme(undefined);
    expect(theme.primary).toBe('cyan');
    expect(theme.border).toBe('dim');
  });

  it('should return dark theme for "dark"', () => {
    const theme = getTheme('dark');
    expect(theme.primary).toBe('cyan');
  });

  it('should return light theme', () => {
    const theme = getTheme('light');
    expect(theme.primary).toBe('blue');
    expect(theme.highlight).toBe('black');
  });

  it('should return neon theme', () => {
    const theme = getTheme('neon');
    expect(theme.primary).toBe('#ff00ff');
    expect(theme.success).toBe('#00ff88');
  });

  it('should fallback to dark for unknown theme', () => {
    const theme = getTheme('unknown');
    expect(theme.primary).toBe('cyan');
  });
});
