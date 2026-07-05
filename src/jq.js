/**
 * Simple jq-style JSON path query.
 * Supports:
 *   .key           — get object key
 *   .key.subkey    — nested
 *   .arr[].field   — array wildcard (returns array)
 *   .arr[0]        — indexed array access
 *   .arr[*].field  — alias for []
 */

export function jqQuery(obj, path) {
  if (!path || path === "." || path === "") return obj;
  if (obj == null) return null;

  // Normalize: ensure no leading dots
  let cleanPath = path.replace(/^\.\s*/, "");

  // Tokenize the path into parts
  // Handles both dot notation and bracket notation
  const parts = [];
  let current = "";
  let i = 0;

  while (i < cleanPath.length) {
    const ch = cleanPath[i];
    if (ch === ".") {
      if (current) {
        parts.push(current);
        current = "";
      }
      i++;
    } else if (ch === "[") {
      // Push current key if any
      if (current) {
        parts.push(current);
        current = "";
      }
      // Find closing bracket
      const close = cleanPath.indexOf("]", i);
      if (close === -1) break;
      const bracketContent = cleanPath.slice(i + 1, close);
      if (bracketContent === "" || bracketContent === "*") {
        parts.push("[]");
      } else {
        // Index or string key
        const num = parseInt(bracketContent, 10);
        if (!isNaN(num) && String(num) === bracketContent) {
          parts.push(num);
        } else {
          parts.push(bracketContent);
        }
      }
      i = close + 1;
    } else {
      current += ch;
      i++;
    }
  }
  if (current) parts.push(current);

  if (parts.length === 0) return obj;

  const results = [];
  const traverse = (currentNode, depth) => {
    if (currentNode == null) return;
    const key = parts[depth];
    if (key === undefined) {
      results.push(currentNode);
      return;
    }
    if (key === "[]" || key === "*") {
      // Array wildcard
      if (Array.isArray(currentNode)) {
        for (const item of currentNode) {
          traverse(item, depth + 1);
        }
      }
    } else if (typeof key === "number" && Array.isArray(currentNode)) {
      // Indexed array access
      if (key >= 0 && key < currentNode.length) {
        traverse(currentNode[key], depth + 1);
      }
    } else if (typeof currentNode === "object" && currentNode !== null) {
      traverse(currentNode[key], depth + 1);
    }
  };

  traverse(obj, 0);
  return results.length === 0 ? null : results.length === 1 ? results[0] : results;
}
