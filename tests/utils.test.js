import { describe, it, expect } from 'vitest';
import { formatJson, contentType } from '../src/utils.js';

describe('formatJson', () => {
  it('should format object with indentation', () => {
    const result = formatJson({ a: 1, b: 2 });
    expect(result).toContain('"a"');
    expect(result).toContain('"b"');
  });

  it('should return JSON.stringify of non-object', () => {
    expect(formatJson('hello')).toBe('"hello"');
  });

  it('should handle errors gracefully', () => {
    const circular = { a: {} };
    circular.a.self = circular;
    const result = formatJson(circular);
    expect(typeof result).toBe('string');
  });
});

describe('contentType', () => {
  it('should detect json', () => {
    expect(contentType({ 'content-type': 'application/json' })).toBe('json');
  });

  it('should handle Content-Type casing', () => {
    expect(contentType({ 'Content-Type': 'application/json' })).toBe('json');
  });

  it('should detect html', () => {
    expect(contentType({ 'content-type': 'text/html' })).toBe('html');
  });

  it('should detect xml', () => {
    expect(contentType({ 'content-type': 'application/xml' })).toBe('xml');
  });

  it('should detect form', () => {
    expect(contentType({ 'content-type': 'application/x-www-form-urlencoded' })).toBe('form');
  });

  it('should default to text', () => {
    expect(contentType({ 'content-type': 'text/plain' })).toBe('text');
  });

  it('should return text for empty headers', () => {
    expect(contentType({})).toBe('text');
  });
});
