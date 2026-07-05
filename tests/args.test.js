import { describe, it, expect } from 'vitest';
import { parseArgs } from '../src/args.js';

describe('parseArgs', () => {
  it('should default to GET with URL', () => {
    const result = parseArgs(['https://api.example.com']);
    expect(result.method).toBe('GET');
    expect(result.url).toBe('https://api.example.com');
  });

  it('should prepend https:// if missing', () => {
    const result = parseArgs(['example.com']);
    expect(result.url).toBe('https://example.com');
  });

  it('should parse -X POST', () => {
    const result = parseArgs(['-X', 'POST', 'https://example.com']);
    expect(result.method).toBe('POST');
  });

  it('should parse --method PUT', () => {
    const result = parseArgs(['--method', 'PUT', 'https://example.com']);
    expect(result.method).toBe('PUT');
  });

  it('should parse headers with -H', () => {
    const result = parseArgs(['-H', 'Content-Type: application/json', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/json');
  });

  it('should parse -d data and switch to POST', () => {
    const result = parseArgs(['-d', '{"key":"val"}', 'https://example.com']);
    expect(result.data).toBe('{"key":"val"}');
    expect(result.method).toBe('POST');
  });

  it('should parse --data-raw', () => {
    const result = parseArgs(['--data-raw', 'hello', 'https://example.com']);
    expect(result.data).toBe('hello');
    expect(result.method).toBe('POST');
  });

  it('should parse query params with -q', () => {
    const result = parseArgs(['-q', 'page=1', '-q', 'limit=10', 'https://example.com']);
    expect(result.url).toContain('page=1');
    expect(result.url).toContain('limit=10');
  });

  it('should parse --auth as Bearer when no colon', () => {
    const result = parseArgs(['--auth', 'tok123', 'https://example.com']);
    expect(result.headers['Authorization']).toBe('Bearer tok123');
  });

  it('should parse --auth user:pass as Basic', () => {
    const result = parseArgs(['--auth', 'user:pass', 'https://example.com']);
    expect(result.headers['Authorization']).toMatch(/^Basic /);
  });

  it('should follow redirects with -L', () => {
    const result = parseArgs(['-L', 'https://example.com']);
    expect(result.followRedirects).toBe(true);
  });

  it('should set insecure with -k', () => {
    const result = parseArgs(['-k', 'https://example.com']);
    expect(result.insecure).toBe(true);
  });

  it('should parse --insecure', () => {
    const result = parseArgs(['--insecure', 'https://example.com']);
    expect(result.insecure).toBe(true);
  });

  it('should parse -n and -c', () => {
    const result = parseArgs(['-n', '100', '-c', '10', 'https://example.com']);
    expect(result.count).toBe(100);
    expect(result.concurrency).toBe(10);
  });

  it('should parse --verbose', () => {
    const result = parseArgs(['--verbose', 'https://example.com']);
    expect(result.verbose).toBe(true);
  });

  it('should parse --output', () => {
    const result = parseArgs(['-o', 'output.txt', 'https://example.com']);
    expect(result.outputFile).toBe('output.txt');
  });

  it('should parse --timeout', () => {
    const result = parseArgs(['--timeout', '5000', 'https://example.com']);
    expect(result.timeout).toBe(5000);
  });

  it('should parse --max-time in seconds', () => {
    const result = parseArgs(['--max-time', '10', 'https://example.com']);
    expect(result.timeout).toBe(10000);
  });

  it('should parse --json', () => {
    const result = parseArgs(['--json', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/json');
    expect(result.jsonOutput).toBe(true);
  });

  it('should parse --form', () => {
    const result = parseArgs(['-f', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(result.form).toBe(true);
  });

  it('should parse --replay', () => {
    const result = parseArgs(['--replay', 'https://example.com']);
    expect(result.replay).toBe(true);
  });

  it('should parse --replay with number', () => {
    const result = parseArgs(['--replay', '3']);
    expect(result.replay).toBe(true);
    expect(result.replayNum).toBe(3);
  });

  it('should parse --history', () => {
    const result = parseArgs(['--history', 'https://example.com']);
    expect(result.history).toBe(true);
  });

  it('should parse --history with number', () => {
    const result = parseArgs(['--history', '2']);
    expect(result.history).toBe(true);
    expect(result.historyNum).toBe(2);
  });

  it('should parse --download', () => {
    const result = parseArgs(['--download', '-o', 'file.bin', 'https://example.com']);
    expect(result.download).toBe(true);
    expect(result.outputFile).toBe('file.bin');
  });

  it('should auto-detect JSON content type from data', () => {
    const result = parseArgs(['-d', '{"key":"val"}', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/json');
  });

  it('should auto-detect form content type from non-JSON data', () => {
    const result = parseArgs(['-d', 'key=val', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
  });

  it('should default count to concurrency if count is 1', () => {
    const result = parseArgs(['-c', '5', 'https://example.com']);
    expect(result.count).toBe(5);
    expect(result.concurrency).toBe(5);
  });

  it('should handle no args gracefully', () => {
    const result = parseArgs([]);
    expect(result.method).toBe('GET');
    expect(result.url).toBe('');
  });
});
