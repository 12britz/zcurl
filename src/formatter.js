import chalk from "chalk";

const Box = { tl: "┌", tr: "┐", ml: "├", mr: "┤", bl: "└", br: "┘", h: "─", v: "│" };
let C = { p: chalk.cyan, s: chalk.green, w: chalk.white, y: chalk.yellow, r: chalk.red, d: chalk.dim };
let W = 52;

function getTermWidth() {
  return process.stdout.columns || 120;
}

export function applyTheme(themeName) {
  const themes = {
    dark:  { p: chalk.cyan, s: chalk.green, w: chalk.white, y: chalk.yellow, r: chalk.red, d: chalk.dim },
    light: { p: chalk.blue, s: chalk.green, w: chalk.black, y: chalk.yellowBright, r: chalk.red, d: chalk.gray },
    neon:  { p: chalk.hex("#ff00ff"), s: chalk.hex("#00ff88"), w: chalk.white, y: chalk.hex("#ffff00"), r: chalk.hex("#ff0055"), d: chalk.dim },
  };
  C = themes[themeName] || themes.dark;
}

export function computeWidth(req, res) {
  const check = (str) => {
    const len = stripAnsi(str).length;
    W = Math.max(W, len + 1);
  };

  if (req) {
    check(req.method + " " + req.url);
    const h = req.headers || {};
    for (const k of Object.keys(h)) check(k.padEnd(22) + " " + String(h[k]));
    if (req.body) {
      const b = fmtBody(req.body, h["Content-Type"]);
      for (const ln of b.split("\n").slice(0, 15)) check(ln);
    }
  }

  if (res) {
    check(String(res.status) + " " + res.statusText);
    const rh = res.headers || {};
    for (const k of Object.keys(rh)) check(k.padEnd(22) + " " + String(rh[k]));
    if (res.body) {
      const b = fmtBody(res.body, rh["content-type"]);
      for (const ln of b.split("\n").slice(0, 15)) check(ln);
    }
  }

  // Cap width: use terminal width - 2, or default 80, up to 120
  const termW = getTermWidth();
  W = Math.min(W, Math.max(termW - 2, 80), 120);
}

function stripAnsi(str) {
  return String(str).replace(/\x1B\[[0-9;]*[mGK]/g, "");
}

// Truncate a string (with ANSI) to a maximum visible character count
function truncateToWidth(str, max) {
  let result = "";
  let idx = 0;
  let currentLen = 0;
  while (idx < str.length) {
    // Skip ANSI escape sequences
    if (str[idx] === "\x1B" && str[idx + 1] === "[") {
      const end = str.indexOf("m", idx);
      if (end !== -1) {
        result += str.slice(idx, end + 1);
        idx = end + 1;
        continue;
      }
    }
    if (currentLen >= max) break;
    result += str[idx];
    currentLen++;
    idx++;
  }
  return result;
}

/**
 * Build a single box row line.
 * @param {string} content - The plain text content (without ANSI).
 * @param {string|null} styled - The styled (with ANSI) version. If null, uses content.
 */
function boxRow(content = "", styled = null) {
  const plain = stripAnsi(content);
  const plainLen = plain.length;
  const innerW = Math.max(0, W - 2); // space for content between │ borders

  let displayStr = styled || content;

  if (plainLen >= innerW) {
    // Truncate: leave room for the ellipsis
    displayStr = truncateToWidth(displayStr, innerW - 1) + C.w("…");
  }

  const displayLen = stripAnsi(displayStr).length;
  const pad = Math.max(0, innerW - displayLen);

  return C.d(Box.v) + " " + displayStr + " ".repeat(pad) + C.d(Box.v);
}

export function formatRequest(req) {
  const lines = [];
  lines.push(C.d(Box.tl + Box.h.repeat(W) + Box.tr));
  lines.push(boxRow(" REQUEST ", C.p.bold(" REQUEST ")));
  lines.push(boxRow(req.method + " " + req.url, C.p(req.method) + " " + C.w(req.url)));
  lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));

  const h = req.headers || {};
  if (Object.keys(h).length) {
    lines.push(boxRow(" Headers ", C.p.bold(" Headers ")));
    for (const k of Object.keys(h)) {
      const val = String(h[k]);
      const display = val.length > 60 ? val.slice(0, 57) + "..." : val;
      lines.push(boxRow(k.padEnd(22) + " " + display, C.p(k.padEnd(22)) + " " + C.w(display)));
    }
    lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));
  }

  if (req.body) {
    lines.push(boxRow(" Body ", C.p.bold(" Body ")));
    const b = fmtBody(req.body, h["Content-Type"]);
    for (const ln of b.split("\n").slice(0, 15)) {
      lines.push(boxRow(ln));
    }
    lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));
  }

  lines.push(C.d(Box.bl + Box.h.repeat(W) + Box.br));
  return lines.join("\n") + "\n";
}

export function formatResponse(res) {
  const lines = [];
  lines.push(C.d(Box.tl + Box.h.repeat(W) + Box.tr));
  lines.push(boxRow(" RESPONSE ", C.p.bold(" RESPONSE ")));

  const sc = res.status < 300 ? C.s : res.status < 400 ? C.y : C.r;
  const statusBadge = res.status < 200 ? " ? " : res.status < 300 ? " ✓ " : res.status < 400 ? " ↻ " : " ✗ ";
  lines.push(boxRow(
    String(res.status) + " " + res.statusText,
    sc.bold(statusBadge + String(res.status)) + " " + C.w(res.statusText)
  ));
  lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));

  lines.push(boxRow(" Headers ", C.p.bold(" Headers ")));
  const rh = res.headers || {};
  for (const k of Object.keys(rh)) {
    const val = String(rh[k]);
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

export function formatTiming(t) {
  if (!t) return "";
  const lines = [];
  lines.push(C.d(Box.tl + Box.h.repeat(W) + Box.tr));
  lines.push(boxRow(" TIMING ", C.p.bold(" TIMING ")));
  lines.push(C.d(Box.ml + Box.h.repeat(W) + Box.mr));

  const ph = [["TTFB", t.ttfb], ["DL", t.download], ["Total", t.total]];
  const mx = Math.max(...ph.map(([, v]) => v || 0), 0.001);
  const bw = 14;

  for (const [l, ms] of ph) {
    if (ms === undefined || ms === null) continue;
    const bl = Math.max(1, Math.round((ms / mx) * bw));
    const bar = "▓".repeat(bl) + "░".repeat(bw - bl);
    const col = ms / t.total > 0.5 ? C.r : ms / t.total > 0.25 ? C.y : C.s;
    const content = l.padEnd(6) + bar + " " + ms.toFixed(0) + " ms";
    const styled = C.d(l.padEnd(6)) + col(bar) + " " + C.w(ms.toFixed(0) + " ms");
    lines.push(boxRow(content, styled));
  }

  lines.push(C.d(Box.bl + Box.h.repeat(W) + Box.br));
  return lines.join("\n") + "\n\n";
}

function fmtBody(b, ct) {
  if (!b) return "(empty)";
  const j = ct?.includes("json") || b.trim().startsWith("{") || b.trim().startsWith("[");
  if (j) try { return syntax(JSON.stringify(JSON.parse(b), null, 2)); } catch { return b; }
  return b.slice(0, 2000);
}

function syntax(json) {
  return json.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
    (m) => {
      let c = C.w;
      if (/^"/.test(m)) {
        if (/:$/.test(m)) { c = C.p; m = m.replace(/:$/, ""); return c(m) + C.d(":"); }
        c = C.y;
      } else if (/true/.test(m)) c = C.s;
      else if (/false/.test(m)) c = C.r;
      else if (/null/.test(m)) c = C.d;
      return c(m);
    }
  );
}
