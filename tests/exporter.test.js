import { describe, it, expect } from 'vitest';
import { exportAsCurl, exportAsPython, exportAsNode } from '../src/exporter.js';

describe('exportAsCurl', () => {
  it('should export a simple GET', () => {
    const req = { method: 'GET', url: 'https://api.example.com', headers: {}, body: null };
    const result = exportAsCurl(req);
    expect(result).toContain("curl -X GET");
    expect(result).toContain("'https://api.example.com'");
  });

  it('should include headers', () => {
    const req = { method: 'POST', url: 'https://api.example.com/data', headers: { 'Content-Type': 'application/json' }, body: '{"key":"val"}' };
    const result = exportAsCurl(req);
    expect(result).toContain("-H 'Content-Type: application/json'");
  });

  it('should include body', () => {
    const req = { method: 'POST', url: 'https://api.example.com/data', headers: {}, body: 'hello' };
    const result = exportAsCurl(req);
    expect(result).toContain("-d 'hello'");
  });

  it('should escape single quotes in body', () => {
    const req = { method: 'POST', url: 'https://api.example.com', headers: {}, body: "it's" };
    const result = exportAsCurl(req);
    expect(result).toContain("'\\''");
  });
});

describe('exportAsPython', () => {
  it('should generate Python requests code', () => {
    const req = { method: 'GET', url: 'https://api.example.com', headers: {}, body: null };
    const result = exportAsPython(req);
    expect(result).toContain('import requests');
    expect(result).toContain("url = 'https://api.example.com'");
    expect(result).toContain('requests.get');
  });

  it('should include headers in Python code', () => {
    const req = { method: 'POST', url: 'https://api.example.com', headers: { 'Content-Type': 'application/json' }, body: '{"key":"val"}' };
    const result = exportAsPython(req);
    expect(result).toContain('"Content-Type"');
    expect(result).toContain('requests.post');
    expect(result).toContain("data='");
  });
});

describe('exportAsNode', () => {
  it('should generate Node fetch code', () => {
    const req = { method: 'GET', url: 'https://api.example.com', headers: {}, body: null };
    const result = exportAsNode(req);
    expect(result).toContain("const url = 'https://api.example.com'");
    expect(result).toContain("method: 'GET'");
    expect(result).toContain('await fetch(url, options)');
  });

  it('should include body in POST', () => {
    const req = { method: 'POST', url: 'https://api.example.com', headers: {}, body: 'test' };
    const result = exportAsNode(req);
    expect(result).toContain('body: "test"');
  });
});
