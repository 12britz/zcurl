import { describe, it, expect } from 'vitest';
import { parseCookieString, mergeCookies } from '../src/cookies.js';

describe('parseCookieString', () => {
  it('should parse single cookie', () => {
    const result = parseCookieString('session=abc123');
    expect(result).toEqual({ session: 'abc123' });
  });

  it('should parse multiple cookies', () => {
    const result = parseCookieString('session=abc123; theme=dark');
    expect(result).toEqual({ session: 'abc123', theme: 'dark' });
  });

  it('should handle empty string', () => {
    expect(parseCookieString('')).toEqual({});
    expect(parseCookieString(null)).toEqual({});
    expect(parseCookieString(undefined)).toEqual({});
  });

  it('should handle whitespace around values', () => {
    const result = parseCookieString(' session = abc123 ; theme = dark ');
    expect(result).toEqual({ session: 'abc123', theme: 'dark' });
  });

  it('should handle cookie without value', () => {
    const result = parseCookieString('session=; theme=dark');
    expect(result).toEqual({ session: '', theme: 'dark' });
  });

  it('should ignore malformed parts', () => {
    const result = parseCookieString('session=abc123; justtext');
    expect(result).toEqual({ session: 'abc123' });
  });
});

describe('mergeCookies', () => {
  it('should add new domain to empty jar', () => {
    const result = mergeCookies('example.com', ['token=xyz'], {});
    expect(result['example.com'].token).toBe('xyz');
  });

  it('should merge Set-Cookie headers into existing jar', () => {
    const existing = { 'example.com': { session: 'old' } };
    const result = mergeCookies('example.com', ['session=new; Path=/'], existing);
    expect(result['example.com'].session).toBe('new');
  });

  it('should preserve existing cookies from other domains', () => {
    const existing = { 'other.com': { data: 'keep' } };
    const result = mergeCookies('example.com', ['token=xyz'], existing);
    expect(result['other.com'].data).toBe('keep');
    expect(result['example.com'].token).toBe('xyz');
  });

  it('should handle multiple Set-Cookie headers', () => {
    const result = mergeCookies('example.com', ['session=abc; Path=/', 'theme=dark; Path=/'], {});
    expect(result['example.com'].session).toBe('abc');
    expect(result['example.com'].theme).toBe('dark');
  });

  it('should handle empty existing jar', () => {
    const result = mergeCookies('example.com', ['test=val'], null);
    expect(result['example.com'].test).toBe('val');
  });
});
