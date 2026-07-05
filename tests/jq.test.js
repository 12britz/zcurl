import { describe, it, expect } from 'vitest';
import { jqQuery } from '../src/jq.js';

describe('jqQuery', () => {
  const data = {
    name: "test",
    items: [
      { id: 1, title: "A" },
      { id: 2, title: "B" },
    ],
    metadata: { count: 2, tags: ["a", "b"] },
  };

  it('should return root for "."', () => {
    expect(jqQuery(data, ".")).toEqual(data);
  });

  it('should return root for empty path', () => {
    expect(jqQuery(data, "")).toEqual(data);
  });

  it('should get top-level key', () => {
    expect(jqQuery(data, "name")).toBe("test");
    expect(jqQuery(data, ".name")).toBe("test");
  });

  it('should get nested value', () => {
    expect(jqQuery(data, "metadata.count")).toBe(2);
  });

  it('should return null for missing key', () => {
    expect(jqQuery(data, "nonexistent")).toBe(null);
  });

  it('should return null for deeply missing key', () => {
    expect(jqQuery(data, "metadata.nonexistent")).toBe(null);
  });

  it('should get all items with [] wildcard', () => {
    const result = jqQuery(data, "items[].title");
    expect(result).toEqual(["A", "B"]);
  });

  it('should get items with [*] wildcard', () => {
    const result = jqQuery(data, "items[*].title");
    expect(result).toEqual(["A", "B"]);
  });

  it('should get indexed array item', () => {
    const result = jqQuery(data, "items[0].title");
    expect(result).toBe("A");
  });

  it('should get all items as objects', () => {
    const result = jqQuery(data, "items[]");
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
  });

  it('should handle null input', () => {
    expect(jqQuery(null, ".name")).toBe(null);
  });

  it('should handle primitive values', () => {
    expect(jqQuery("hello", ".")).toBe("hello");
  });

  it('should handle nested wildcards', () => {
    const nested = {
      groups: [
        { users: [{ name: "Alice" }, { name: "Bob" }] },
        { users: [{ name: "Charlie" }] },
      ],
    };
    const result = jqQuery(nested, "groups[].users[].name");
    expect(result).toEqual(["Alice", "Bob", "Charlie"]);
  });
});
