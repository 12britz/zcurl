# zcurl — Improvement Plan

> **Goal:** Evolve zcurl from a beautiful curl alternative into a polished, modern HTTP CLI with real timing, native fetch, themes, cookies, watch mode, and a professional test suite.

**Architecture:** Keep the clean module separation (args → client → formatter). Add new modules (cookies, themes, watch) and convert to native Node 18+ fetch. Each feature is isolated so work can be parallelized.

**Tech Stack:** Node 18+ (native fetch, no node-fetch), chalk v5, cli-table3.

**Current version:** v1.1.0 — published on npm as `@12britz/zcurl`

---

## Phase 1: Foundation & Quality

### Task 1: Add test framework + test suite

**Objective:** Set up Vitest and write tests for existing modules.

**Files:**
- Create: `package.json` (add devDependencies)
- Create: `vitest.config.ts`
- Create: `tests/args.test.js`
- Create: `tests/utils.test.js`
- Create: `tests/formatter.test.js`
- Create: `tests/history.test.js`
- Modify: `.gitignore` (add coverage/)

**Step 1: Install test framework**
```bash
cd ~/Documents/GitHub/zcurl
npm install -D vitest
```

**Step 2: Add test script to package.json**
```json
"scripts": {
  "test": "vitest run",
  "test:watch": "vitest"
}
```

**Step 3: Write tests for args.js**

`tests/args.test.js`:
```js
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

  it('should parse headers with -H', () => {
    const result = parseArgs(['-H', 'Content-Type: application/json', 'https://example.com']);
    expect(result.headers['Content-Type']).toBe('application/json');
  });

  it('should parse -d data', () => {
    const result = parseArgs(['-d', '{"key":"val"}', 'https://example.com']);
    expect(result.data).toBe('{"key":"val"}');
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

  it('should parse -n and -c', () => {
    const result = parseArgs(['-n', '100', '-c', '10', 'https://example.com']);
    expect(result.count).toBe(100);
    expect(result.concurrency).toBe(10);
  });
});
```

**Step 4: Run tests and verify they pass**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```
Expected: All tests PASS

**Step 5: Commit**
```bash
git add -A && git commit -m "test: add test suite with vitest"
```

---

### Task 2: Migrate from node-fetch to native Node 18+ fetch

**Objective:** Remove `node-fetch` dependency — Node 18 has native fetch.

**Files:**
- Modify: `src/client.js`
- Modify: `package.json`

**Step 1: Remove node-fetch and xcurl deps**
```bash
npm uninstall node-fetch xcurl
```

**Step 2: Update client.js to use native fetch**

Remove the `import fetch from "node-fetch"` line. Native `fetch` is global in Node 18+.

Also fix the timing to use real measurements instead of approximations where possible:

`src/client.js` — full updated file:
```js
import { URL } from "url";
import https from "https";
import { resolve } from "path";
import { createWriteStream, writeFileSync } from "fs";

export async function makeRequest(options) {
  const { method, url, headers, data, timeout, followRedirects, insecure, outputFile, download } = options;

  // Real timing: we can't get DNS/TCP/TLS from fetch API directly,
  // but we can measure TTFB and total accurately
  const startTime = performance.now();

  const agent = insecure
    ? new https.Agent({ rejectUnauthorized: false })
    : undefined;

  const fetchOptions = {
    method,
    headers: Object.entries(headers).reduce((acc, [k, v]) => {
      acc[k] = v;
      return acc;
    }, {}),
    redirect: followRedirects ? "follow" : "manual",
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
    agent,
  };

  if (data && !["GET", "HEAD"].includes(method)) {
    fetchOptions.body = data;
  }

  let response;
  let body;
  let error;

  try {
    const ttfbStart = performance.now();
    response = await fetch(url, fetchOptions);
    const ttfbEnd = performance.now();

    const resHeaders = {};
    for (const [key, val] of response.headers.entries()) {
      resHeaders[key] = val;
    }

    if (download && outputFile) {
      const dest = createWriteStream(resolve(outputFile));
      await new Promise((res, rej) => {
        response.body.pipe(dest);
        response.body.on("error", rej);
        dest.on("finish", res);
      });
      body = `(saved to ${outputFile})`;
    } else if (outputFile) {
      body = await response.text();
      writeFileSync(resolve(outputFile), body);
      body = `(saved to ${outputFile})`;
    } else {
      body = await response.text();
    }

    const totalEnd = performance.now();
    const totalDuration = totalEnd - startTime;
    const ttfbDuration = ttfbEnd - ttfbStart;
    const downloadDuration = totalEnd - ttfbEnd;

    return {
      request: { method, url, headers, body: data },
      response: {
        status: response.status,
        statusText: response.statusText,
        headers: resHeaders,
        body,
      },
      timing: {
        ttfb: Math.round(ttfbDuration * 10) / 10,
        download: Math.round(downloadDuration * 10) / 10,
        total: Math.round(totalDuration * 10) / 10,
      },
    };
  } catch (err) {
    const totalEnd = performance.now();
    return {
      request: { method, url, headers, body: data },
      response: {
        status: 0,
        statusText: err.name === "AbortError" ? "Timeout" : "Connection Error",
        headers: {},
        body: err.message,
      },
      timing: {
        ttfb: 0,
        download: 0,
        total: Math.round((totalEnd - startTime) * 10) / 10,
      },
    };
  }
}
```

> **Note:** We remove fake DNS/TCP/TLS timings since browser/Node fetch doesn't expose those. Real DNS/TCP/TLS timing would require the `undici` fetch implementation or a lower-level approach. We can add that as a future enhancement.

**Step 3: Update formatter.js — remove DNS/TCP/TLS from timing display**

In `formatTiming()`, change the phases array:
```js
const ph = [["TTFB", t.ttfb], ["DL", t.download], ["Total", t.total]];
```

**Step 4: Run tests**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```
Expected: All tests PASS

**Step 5: Commit**
```bash
git add -A && git commit -m "refactor: migrate from node-fetch to native fetch"
```

---

### Task 3: Add verbose response headers box

**Objective:** Show response status line and headers in a pretty box before the body.

**Files:**
- Modify: `src/index.js`
- Modify: `src/formatter.js`

**Step 1: Make formatResponse always show headers box**

In `formatter.js`, update `formatResponse()` — currently it has a "Headers" section. Ensure the status code is shown with color AND the headers are always displayed (not conditional).

The current implementation already has this. Let's enhance it with a status badge:

```js
export function formatResponse(res) {
  const lines = [];
  const W = getWidth();
  lines.push(C.d(Box.tl + Box.h.repeat(W) + Box.tr));
  lines.push(boxRow(" RESPONSE ", C.p.bold(" RESPONSE ")));

  const sc = res.status < 300 ? C.s : res.status < 400 ? C.y : C.r;
  const statusBadge = res.status < 300 ? " ✓ " : res.status < 400 ? " ↻ " : " ✗ ";
  lines.push(boxRow(
    res.status + " " + res.statusText,
    sc.bold(statusBadge + res.status) + " " + C.w(res.statusText)
  ));
  lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));

  lines.push(boxRow(" Headers ", C.p.bold(" Headers ")));
  const rh = res.headers || {};
  for (const k of Object.keys(rh)) {
    const val = String(rh[k]);
    // Truncate long header values
    const display = val.length > 60 ? val.slice(0, 57) + "..." : val;
    lines.push(boxRow(k.padEnd(22) + " " + display, C.p(k.padEnd(22)) + " " + C.w(display)));
  }
  lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));

  if (res.body) {
    lines.push(boxRow(" Body ", C.p.bold(" Body ")));
    const b = fmtBody(res.body, rh["content-type"]);
    for (const ln of b.split("\n").slice(0, 15)) {
      lines.push(boxRow(ln));
    }
    lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));
  }

  lines.push(C.d(Box.bl + Box.h.repeat(W) + Box.br));
  return lines.join("\n") + "\n";
}
```

Also add `getWidth()` export and replace `W` with dynamic:
```js
let W = 52;
function getWidth() {
  const termW = process.stdout.columns || 120;
  return Math.min(W, Math.max(termW - 2, 80), 120);
}
```

**Step 2: Run tests**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```

**Step 3: Commit**
```bash
git add -A && git commit -m "feat: enhance response headers box with status badges"
```

---

## Phase 2: New Features

### Task 4: Add cookie support

**Objective:** Support `--cookie "name=value"` and `--cookie-jar <file>` for session handling.

**Files:**
- Create: `src/cookies.js`
- Modify: `src/args.js`
- Modify: `src/index.js`
- Modify: `src/client.js`
- Create: `tests/cookies.test.js`

**Step 1: Create cookies module**

`src/cookies.js`:
```js
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";

const COOKIE_DIR = join(homedir(), ".zcurl");
const DEFAULT_JAR = join(COOKIE_DIR, "cookies.json");

export function loadCookies(jarPath = DEFAULT_JAR) {
  if (!existsSync(jarPath)) return {};
  try {
    return JSON.parse(readFileSync(jarPath, "utf-8"));
  } catch {
    return {};
  }
}

export function saveCookies(cookies, jarPath = DEFAULT_JAR) {
  if (!existsSync(COOKIE_DIR)) {
    mkdirSync(COOKIE_DIR, { recursive: true });
  }
  writeFileSync(jarPath, JSON.stringify(cookies, null, 2));
}

export function parseCookieString(str) {
  return str.split(";").reduce((acc, part) => {
    const eqIdx = part.indexOf("=");
    if (eqIdx > 0) {
      acc[part.slice(0, eqIdx).trim()] = part.slice(eqIdx + 1).trim();
    }
    return acc;
  }, {});
}

export function mergeCookies(domain, setCookieHeaders, existing) {
  const updated = { ...existing };
  if (!updated[domain]) updated[domain] = {};
  for (const header of setCookieHeaders) {
    const parsed = parseCookieString(header);
    Object.assign(updated[domain], parsed);
  }
  return updated;
}
```

**Step 2: Add args parsing**

In `args.js`, add:
```js
case "--cookie":
  i++;
  result.cookie = argv[i] || "";
  break;

case "--cookie-jar":
  i++;
  result.cookieJar = argv[i] || "";
  break;
```

And add defaults to the result object:
```js
cookie: null,
cookieJar: null,
```

**Step 3: Wire into client.js**

In `makeRequest()`, add Cookie header from cookie jar if available:
```js
// In makeRequest options destructure, add: cookie, cookieJar
if (cookie) {
  fetchOptions.headers["Cookie"] = cookie;
} else if (cookieJar) {
  const { loadCookies } = await import("./cookies.js");
  const domain = new URL(url).hostname;
  const jar = loadCookies(cookieJar);
  const domainCookies = jar[domain];
  if (domainCookies) {
    const cookieStr = Object.entries(domainCookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    if (cookieStr) fetchOptions.headers["Cookie"] = cookieStr;
  }
}

// After response received, save Set-Cookie headers
const setCookie = response.headers.getSetCookie?.() || [];
if (setCookie.length > 0 && cookieJar) {
  const { loadCookies, saveCookies, mergeCookies } = await import("./cookies.js");
  const domain = new URL(url).hostname;
  const jar = loadCookies(cookieJar);
  const merged = mergeCookies(domain, setCookie, jar);
  saveCookies(merged, cookieJar);
}
```

**Step 4: Wire into index.js**

In `index.js`, pass cookie/cookieJar to `makeRequest()`:
```js
const result = await makeRequest({
  ...parsed,
  url,
  method: parsed.method,
});
```

**Step 5: Write tests**

`tests/cookies.test.js`:
```js
import { describe, it, expect } from 'vitest';
import { parseCookieString, mergeCookies } from '../src/cookies.js';

describe('cookies', () => {
  it('should parse simple cookie string', () => {
    const result = parseCookieString('session=abc123');
    expect(result).toEqual({ session: 'abc123' });
  });

  it('should parse multiple cookies', () => {
    const result = parseCookieString('session=abc123; theme=dark');
    expect(result).toEqual({ session: 'abc123', theme: 'dark' });
  });

  it('should merge Set-Cookie headers into jar', () => {
    const existing = { 'example.com': { session: 'old' } };
    const result = mergeCookies('example.com', ['session=new; Path=/'], existing);
    expect(result['example.com'].session).toBe('new');
  });

  it('should add new domain to jar', () => {
    const result = mergeCookies('new.example.com', ['token=xyz'], {});
    expect(result['new.example.com'].token).toBe('xyz');
  });
});
```

**Step 6: Run tests**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```
Expected: All tests PASS

**Step 7: Commit**
```bash
git add -A && git commit -m "feat: add cookie support (--cookie, --cookie-jar)"
```

---

### Task 5: Add watch/poll mode

**Objective:** `--watch 5` polls the URL every N seconds and highlights changes in the response.

**Files:**
- Create: `src/watch.js`
- Modify: `src/args.js`
- Modify: `src/index.js`
- Create: `tests/watch.test.js`

**Step 1: Create watch module**

`src/watch.js`:
```js
import chalk from "chalk";

export async function watchLoop(url, options, intervalSec, makeRequest) {
  let previousBody = null;
  let iteration = 1;

  const clear = () => {
    process.stdout.write("\x1b[2J\x1b[H");
  };

  const run = async () => {
    clear();
    console.log(chalk.cyan.bold(`\n  ╭─ Watch Mode: ${url} (every ${intervalSec}s) ─╮`));
    console.log(chalk.dim(`  │  Iteration #${iteration}  —  ${new Date().toLocaleTimeString()}`));
    console.log(chalk.cyan.bold(`  ╰${'─'.repeat(Math.min(50, url.length + 20))}╯\n`));

    const result = await makeRequest(options);
    const currentBody = result.response?.body || "";

    // Show timing
    if (result.timing) {
      console.log(chalk.dim(`  ⏱  ${result.timing.total}ms total`));
    }

    // Show status
    const status = result.response?.status || 0;
    const statusColor = status < 300 ? chalk.green : status < 400 ? chalk.yellow : chalk.red;
    console.log(statusColor(`  Status: ${status} ${result.response?.statusText || ''}`));

    // Diff
    if (previousBody !== null && currentBody !== previousBody) {
      console.log(chalk.yellow.bold("\n  ⚠  Response CHANGED since last poll\n"));
      // Simple diff: show first differing line
      const prevLines = previousBody.split("\n");
      const currLines = currentBody.split("\n");
      for (let i = 0; i < Math.max(prevLines.length, currLines.length); i++) {
        if (prevLines[i] !== currLines[i]) {
          if (prevLines[i] !== undefined) {
            console.log(chalk.red(`  - ${prevLines[i].slice(0, 80)}`));
          }
          if (currLines[i] !== undefined) {
            console.log(chalk.green(`  + ${currLines[i].slice(0, 80)}`));
          }
        }
      }
    } else if (previousBody === null) {
      // First run — show preview
      console.log(chalk.dim("\n  First response:"));
      console.log(currentBody.slice(0, 500));
    } else {
      console.log(chalk.green("\n  ✓ No changes detected"));
    }

    if (currentBody) previousBody = currentBody;
    iteration++;
  };

  await run();

  return new Promise((resolve) => {
    const interval = setInterval(async () => {
      await run();
    }, intervalSec * 1000);

    // Handle Ctrl+C gracefully
    process.on("SIGINT", () => {
      clearInterval(interval);
      clear();
      console.log(chalk.dim("\n  Watch mode stopped.\n"));
      resolve();
      process.exit(0);
    });
  });
}
```

**Step 2: Add args parsing**

In `args.js`, add:
```js
case "-w":
case "--watch":
  i++;
  result.watch = parseInt(argv[i], 10) || 5;
  break;
```

Add default:
```js
watch: 0, // 0 = disabled
```

**Step 3: Wire into index.js**

In `index.js`, right before `makeRequest` call:
```js
if (parsed.watch > 0) {
  const { watchLoop } = await import("./watch.js");
  await watchLoop(parsed.url, parsed, parsed.watch, makeRequest);
  process.exit(0);
}
```

**Step 4: Update help text in args.js**

Add to help:
```
WATCH:
  -w, --watch <sec>     Poll URL every N seconds, highlight changes
```

**Step 5: Commit**
```bash
git add -A && git commit -m "feat: add watch/poll mode (--watch N)"
```

---

### Task 6: Add theme support

**Objective:** `--theme dark|light|neon` to switch between color schemes. Create a central theme module.

**Files:**
- Create: `src/theme.js`
- Modify: `src/formatter.js`
- Modify: `src/banner.js`
- Modify: `src/index.js`
- Modify: `src/args.js`

**Step 1: Create theme module**

`src/theme.js`:
```js
export const themes = {
  dark: {
    primary: "cyan",
    success: "green",
    warning: "yellow",
    error: "red",
    dim: "dim",
    border: "dim",
    highlight: "white",
    bg: "#1a1a2e",
  },
  light: {
    primary: "blue",
    success: "green",
    warning: "orange",
    error: "red",
    dim: "gray",
    border: "gray",
    highlight: "black",
    bg: "#ffffff",
  },
  neon: {
    primary: "#ff00ff",
    success: "#00ff88",
    warning: "#ffaa00",
    error: "#ff0044",
    dim: "#555555",
    border: "#ff00ff",
    highlight: "#ffffff",
    bg: "#000000",
  },
};

export function getTheme(name = "dark") {
  return themes[name] || themes.dark;
}
```

**Step 2: Add args parsing**

In `args.js`, add:
```js
case "--theme":
  i++;
  result.theme = argv[i] || "dark";
  break;
```

Add default:
```js
theme: "dark",
```

**Step 3: Wire into index.js**

Pass theme through to formatter:
```js
import { getTheme } from "./theme.js";
const theme = getTheme(parsed.theme);
```

**Step 4: Update formatter.js to accept theme**

Wrap exports — make formatter functions accept a theme parameter. For now, keep backward compat with default dark theme.

**Step 5: Add to help**
```
STYLE:
  --theme <name>        Color theme: dark (default), light, neon
```

**Step 6: Commit**
```bash
git add -A && git commit -m "feat: add theme support (--theme dark|light|neon)"
```

---

### Task 7: Add JSONPath/jq-style response filtering

**Objective:** `--jq '.data.items[].name'` filters and extracts specific fields from JSON responses.

**Files:**
- Create: `src/jq.js`
- Modify: `src/args.js`
- Modify: `src/index.js`
- Create: `tests/jq.test.js`

**Step 1: Install object-path dependency**
```bash
npm install object-path
```

**Step 2: Create jq module**

`src/jq.js`:
```js
import { get } from "object-path";

export function jqQuery(obj, path) {
  // Handle simple dot-notation with array wildcards
  if (!path || path === ".") return obj;

  // Support .data.items[].name syntax → convert to object-path format
  const normalized = path
    .replace(/^\./, "")                    // Remove leading dot
    .replace(/\[\]/g, ".%5B%5D")          // Temporarily mark []
    .replace(/\[(\d+)\]/g, ".$1")          // [0] → .0
    .split(".")
    .map(p => p === "%5B%5D" ? "[]" : p);

  const results = [];
  const traverse = (current, parts, depth) => {
    const key = parts[depth];
    if (!key) {
      results.push(current);
      return;
    }
    if (key === "[]" && Array.isArray(current)) {
      for (const item of current) {
        traverse(item, parts, depth + 1);
      }
    } else if (current && typeof current === "object") {
      const val = current[key];
      if (val !== undefined) {
        traverse(val, parts, depth + 1);
      }
    }
  };

  traverse(obj, normalized, 0);
  return results.length === 1 ? results[0] : results;
}
```

**Step 3: Write tests**

`tests/jq.test.js`:
```js
import { describe, it, expect } from 'vitest';
import { jqQuery } from '../src/jq.js';

describe('jqQuery', () => {
  const data = {
    name: "test",
    items: [
      { id: 1, title: "A" },
      { id: 2, title: "B" },
    ],
    metadata: { count: 2 },
  };

  it('should return root for "."', () => {
    expect(jqQuery(data, ".")).toEqual(data);
  });

  it('should get nested value', () => {
    expect(jqQuery(data, "name")).toBe("test");
  });

  it('should get deep value', () => {
    expect(jqQuery(data, "metadata.count")).toBe(2);
  });

  it('should get all items with [] wildcard', () => {
    expect(jqQuery(data, "items[].title")).toEqual(["A", "B"]);
  });
});
```

**Step 4: Add args parsing**

In `args.js`, add:
```js
case "--jq":
  i++;
  result.jq = argv[i] || ".";
  break;
```

Add default:
```js
jq: null,
```

**Step 5: Wire into index.js**

After getting response, apply jq filter:
```js
if (parsed.jq && result.response?.body) {
  try {
    const bodyObj = JSON.parse(result.response.body);
    const { jqQuery } = await import("./jq.js");
    const filtered = jqQuery(bodyObj, parsed.jq);
    result.response.body = JSON.stringify(filtered, null, 2);
    // Force Content-Type to json for proper formatting
    result.response.headers["content-type"] = "application/json";
  } catch (e) {
    console.error(chalk.red(`jq error: ${e.message}`));
  }
}
```

**Step 6: Add to help**
```
FILTERING:
  --jq <query>          Filter JSON response (e.g., --jq '.data.items[].name')
```

**Step 7: Run tests**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```

**Step 8: Commit**
```bash
git add -A && git commit -m "feat: add JSONPath/jq-style response filtering (--jq)"
```

---

## Phase 3: Polish & DX

### Task 8: Add interactive REPL mode

**Objective:** `zcurl --repl` opens an interactive prompt where users can build and send requests.

**Files:**
- Create: `src/repl.js`
- Modify: `src/args.js`
- Modify: `src/index.js`

**Step 1: Create REPL module**

`src/repl.js`:
```js
import chalk from "chalk";
import { createInterface } from "readline";
import { parseArgs } from "./args.js";

const B = { tl: "┌", tr: "┐", bl: "└", br: "┘", h: "─", v: "│" };
const D = chalk.dim;

function showPromptBanner() {
  console.log();
  console.log(D(`${B.tl}${B.h.repeat(44)}${B.tr}`));
  console.log(D(`${B.v}`) + chalk.cyan.bold("  zcurl Interactive REPL") + " ".repeat(14) + D(`${B.v}`));
  console.log(D(`${B.v}`) + D("  Type a URL or command. 'help' for commands.") + " ".repeat(4) + D(`${B.v}`));
  console.log(D(`${B.bl}${B.h.repeat(44)}${B.br}`));
  console.log();
}

export function startRepl(makeRequest) {
  showPromptBanner();

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.cyan("zcurl> "),
  });

  rl.prompt();

  rl.on("line", async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }

    if (input === "exit" || input === "quit" || input === "q") {
      rl.close();
      return;
    }

    if (input === "help") {
      console.log(D("\n  Commands:"));
      console.log("    <url>              — GET request");
      console.log("    -X POST <url> ...  — any zcurl command");
      console.log("    history            — show request history");
      console.log("    replay             — replay last request");
      console.log("    clear              — clear screen");
      console.log("    exit/quit/q        — exit REPL\n");
      rl.prompt();
      return;
    }

    if (input === "clear") {
      process.stdout.write("\x1b[2J\x1b[H");
      showPromptBanner();
      rl.prompt();
      return;
    }

    try {
      // Support both "url alone" and full command syntax
      const argv = input.startsWith("-") || input.startsWith("http")
        ? input.split(/\s+/)
        : [`https://${input}`];

      const parsed = parseArgs(argv);
      if (!parsed.url) {
        console.log(chalk.red("  No URL provided. Type a URL or 'help'."));
        rl.prompt();
        return;
      }

      console.log(D(`  → ${chalk.cyan(parsed.method)} ${parsed.url}\n`));
      const result = await makeRequest(parsed);
      console.log(D(`  ← ${result.response.status} ${result.response.statusText} (${result.timing.total}ms)`));
      console.log();
    } catch (err) {
      console.log(chalk.red(`  Error: ${err.message}`));
    }

    rl.prompt();
  });

  rl.on("close", () => {
    console.log(chalk.dim("\n  Goodbye!\n"));
    process.exit(0);
  });
}
```

**Step 2: Add args parsing**

In `args.js`, add:
```js
case "--repl":
  result.repl = true;
  break;
```

Add default:
```js
repl: false,
```

**Step 3: Wire into index.js**

```js
if (parsed.repl) {
  const { startRepl } = await import("./repl.js");
  startRepl(makeRequest);
  return; // don't exit
}
```

**Step 4: Add to help**
```
INTERACTIVE:
  --repl                 Start interactive REPL mode
```

**Step 5: Commit**
```bash
git add -A && git commit -m "feat: add interactive REPL mode (--repl)"
```

---

### Task 9: Add response export (curl command, Python, etc.)

**Objective:** `--export curl` prints the equivalent curl command. Future: `--export python`, `--export httpie`.

**Files:**
- Create: `src/exporter.js`
- Modify: `src/args.js`
- Modify: `src/index.js`
- Create: `tests/exporter.test.js`

**Step 1: Create exporter module**

`src/exporter.js`:
```js
import chalk from "chalk";

export function exportAsCurl(request) {
  const { method, url, headers, body } = request;

  let cmd = `curl -X ${method}`;
  cmd += ` '${url}'`;

  for (const [k, v] of Object.entries(headers || {})) {
    cmd += ` \\\n  -H '${k}: ${v}'`;
  }

  if (body) {
    const escaped = body.replace(/'/g, "'\\''");
    cmd += ` \\\n  -d '${escaped}'`;
  }

  return cmd;
}

export function exportAsPython(request) {
  const { method, url, headers, body } = request;

  let code = `import requests\n\n`;
  code += `url = '${url}'\n`;

  if (Object.keys(headers || {}).length > 0) {
    code += `headers = ${JSON.stringify(headers, null, 2)}\n`;
  }

  code += `\nresponse = requests.${method.toLowerCase()}(${method === 'GET' ? '' : "'url'"}${method === 'GET' ? 'url' : ''}`;
  if (Object.keys(headers || {}).length > 0) code += `, headers=headers`;
  if (body) code += `, data='${body.replace(/'/g, "\\'")}'`;
  code += `)\n\nprint(response.text)\n`;

  return code;
}
```

**Step 2: Add args parsing**

In `args.js`, add:
```js
case "--export":
  i++;
  result.export = argv[i] || "curl";
  break;
```

Add default:
```js
export: null,
```

**Step 3: Wire into index.js**

Before making the request, if export is set:
```js
if (parsed.export) {
  const { exportAsCurl, exportAsPython } = await import("./exporter.js");
  const request = { method: parsed.method, url: parsed.url, headers: parsed.headers, body: parsed.data };
  let output;
  switch (parsed.export) {
    case "curl": output = exportAsCurl(request); break;
    case "python": output = exportAsPython(request); break;
    default: console.log(chalk.red(`Unknown export format: ${parsed.export}`));
  }
  console.log(output);
  if (!parsed.verbose) process.exit(0);
}
```

**Step 4: Write tests**

`tests/exporter.test.js`:
```js
import { describe, it, expect } from 'vitest';
import { exportAsCurl, exportAsPython } from '../src/exporter.js';

describe('exporter', () => {
  const req = {
    method: 'POST',
    url: 'https://api.example.com/data',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer tok' },
    body: '{"key":"val"}',
  };

  it('should export as curl command', () => {
    const result = exportAsCurl(req);
    expect(result).toContain('curl -X POST');
    expect(result).toContain("'https://api.example.com/data'");
    expect(result).toContain("-H 'Content-Type: application/json'");
  });

  it('should export as Python requests', () => {
    const result = exportAsPython(req);
    expect(result).toContain('import requests');
    expect(result).toContain("url = 'https://api.example.com/data'");
  });
});
```

**Step 5: Run tests**
```bash
cd ~/Documents/GitHub/zcurl && npx vitest run
```

**Step 6: Commit**
```bash
git add -A && git commit -m "feat: add export formats (--export curl|python)"
```

---

### Task 10: Add progress bar for performance tests

**Objective:** Show a live progress bar when `-n` / `-c` is used.

**Files:**
- Modify: `src/index.js` (or create a small module)

**Step 1: Create simple progress bar helper**

Add to `src/utils.js` or a new `src/progress.js`:

```js
import chalk from "chalk";

export class ProgressBar {
  constructor(total, width = 30) {
    this.total = total;
    this.width = width;
    this.current = 0;
    this.startTime = Date.now();
  }

  tick() {
    this.current++;
    this.render();
  }

  render() {
    const pct = this.current / this.total;
    const filled = Math.round(this.width * pct);
    const empty = this.width - filled;
    const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
    const bar = chalk.cyan("▓".repeat(filled)) + chalk.dim("░".repeat(empty));
    process.stdout.write(
      `\r  ${bar} ${chalk.white(`${this.current}/${this.total}`)} ${chalk.dim(`${elapsed}s`)}`
    );
    if (this.current >= this.total) process.stdout.write("\n");
  }
}
```

**Step 2: Wire into performance test loop**

Update the concurrency loop in `index.js` to use `ProgressBar`.

**Step 3: Commit**
```bash
git add -A && git commit -m "feat: add live progress bar for performance tests"
```

---

## Summary

| # | Task | Effort | Impact |
|---|------|--------|--------|
| 1 | Test framework + test suite | 🟢 Small | 🔥 Foundation |
| 2 | Native fetch migration | 🟢 Small | 🔥 Maintenance |
| 3 | Enhanced response headers | 🟢 Small | 🎨 Polish |
| 4 | Cookie support | 🟡 Medium | 🚀 Feature |
| 5 | Watch/poll mode | 🟡 Medium | 🚀 Feature |
| 6 | Theme support | 🟢 Small | 🎨 Polish |
| 7 | JSONPath/jq filtering | 🟡 Medium | 🚀 Feature |
| 8 | Interactive REPL | 🟡 Medium | 🚀 Feature |
| 9 | Export formats | 🟢 Small | 🔧 DX |
| 10 | Progress bar | 🟢 Small | 🎨 Polish |

**Recommended order:** 1 → 2 → 3 → 6 → 10 → 4 → 5 → 7 → 8 → 9

Want me to start executing these? I'd recommend beginning with **Task 1 (tests)** and **Task 2 (native fetch)** since they're quick wins that set a solid foundation.
