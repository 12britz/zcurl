#!/usr/bin/env node

import chalk from "chalk";
import { parseArgs } from "./args.js";
import { showBanner } from "./banner.js";
import { makeRequest } from "./client.js";
import { formatRequest, formatResponse, formatTiming, computeWidth, applyTheme } from "./formatter.js";
import { loadHistory, saveToHistory, showHistory, getHistoryEntry } from "./history.js";
import { getTheme } from "./theme.js";

const args = process.argv.slice(2);

if (args.length === 0) {
  showBanner();
  process.exit(0);
}

const parsed = parseArgs(args);

// Apply theme if specified
if (parsed.theme) {
  applyTheme(parsed.theme);
}

// --repl: interactive mode
if (parsed.repl) {
  const { startRepl } = await import("./repl.js");
  startRepl(makeRequest);
  process.exit(0);
}

// --export: export request as curl/python/node (no actual request)
if (parsed.export) {
  const { exportAsCurl, exportAsPython, exportAsNode } = await import("./exporter.js");
  const request = { method: parsed.method, url: parsed.url, headers: parsed.headers, body: parsed.data };
  let output;
  switch (parsed.export) {
    case "curl": output = exportAsCurl(request); break;
    case "python": output = exportAsPython(request); break;
    case "node": output = exportAsNode(request); break;
    default:
      console.log(chalk.red(`Unknown export format: ${parsed.export}. Use: curl, python, node`));
      process.exit(1);
  }
  console.log(output);
  process.exit(0);
}

// --history: show request history
if (parsed.history) {
  if (parsed.historyNum) {
    const entry = getHistoryEntry(parsed.historyNum);
    if (entry) {
      showHistory(parsed.historyNum);
    } else {
      console.log(chalk.red(`History entry #${parsed.historyNum} not found.`));
    }
  } else {
    showHistory();
  }
  process.exit(0);
}

// --replay: replay a previous request
if (parsed.replay) {
  let entry;
  if (parsed.replayNum) {
    entry = getHistoryEntry(parsed.replayNum);
    if (!entry) {
      console.log(chalk.red(`History entry #${parsed.replayNum} not found.`));
      process.exit(1);
    }
  } else {
    const history = loadHistory();
    entry = history[history.length - 1];
    if (!entry) {
      console.log(chalk.red("No previous requests found in history."));
      process.exit(1);
    }
  }
  parsed.method = entry.method || "GET";
  parsed.url = entry.url;
  parsed.headers = entry.headers || {};
  parsed.data = entry.body || null;
}

// --watch: polling mode
if (parsed.watch > 0) {
  const { watchLoop } = await import("./watch.js");
  await watchLoop(parsed.url, parsed, parsed.watch, makeRequest);
  process.exit(0);
}

// --jq: JSONPath filtering
if (parsed.jq) {
  const { jqQuery } = await import("./jq.js");
  // Need to fetch first, then filter output
  const { request, response, timing } = await makeRequest(parsed);

  if (response.body) {
    try {
      const bodyObj = JSON.parse(response.body);
      const filtered = jqQuery(bodyObj, parsed.jq);
      response.body = JSON.stringify(filtered, null, 2);
      response.headers["content-type"] = "application/json";
    } catch (e) {
      console.error(chalk.red(`jq error: ${e.message}`));
    }
  }

  computeWidth(request, response);
  console.log(formatRequest(request));
  console.log(formatResponse(response));
  console.log(formatTiming(timing));

  saveToHistory({ method: parsed.method, url: parsed.url, headers: parsed.headers, body: parsed.data });
  process.exit(0);
}

// Concurrency / Performance test
if (parsed.count > 1) {
  const results = [];
  const concurrency = Math.max(1, parsed.concurrency || 1);
  const total = parsed.count;
  const queue = Array.from({ length: total }, (_, i) => i);

  const { ProgressBar } = await import("./utils.js");
  const bar = new ProgressBar(total);

  process.stdout.write(chalk.cyan(`\n🚀 Dispatching ${total} requests (${concurrency} concurrent)...\n\n`));

  const workers = Array.from({ length: Math.min(concurrency, total) }, async () => {
    while (queue.length > 0) {
      const id = queue.shift();
      try {
        const res = await makeRequest(parsed);
        results.push({ id, status: res.response.status, timing: res.timing });
        bar.tick();
      } catch (err) {
        results.push({ id, status: 0, error: err.message });
        bar.tick();
      }
    }
  });

  await Promise.all(workers);
  process.stdout.write("\n");

  const success = results.filter(r => r.status >= 200 && r.status < 300).length;
  const failed = total - success;
  const timings = results.filter(r => r.timing).map(r => r.timing.total);
  const avgTime = timings.length ? (timings.reduce((a, b) => a + b, 0) / timings.length) : 0;
  const minTime = timings.length ? Math.min(...timings) : 0;
  const maxTime = timings.length ? Math.max(...timings) : 0;

  console.log(chalk.bold.cyan("\n── CONCURRENCY SUMMARY ──"));
  console.log(`${chalk.white("Total Requests:  ")} ${total}`);
  console.log(`${chalk.white("Success:         ")} ${chalk.green(success)}`);
  console.log(`${chalk.white("Failed:          ")} ${chalk.red(failed)}`);
  console.log(`${chalk.white("Average Time:    ")} ${chalk.yellow(avgTime.toFixed(2) + " ms")}`);
  console.log(`${chalk.white("Min / Max:       ")} ${chalk.dim(minTime.toFixed(2))} / ${chalk.dim(maxTime.toFixed(2))} ms`);
  console.log(chalk.bold.cyan("─────────────────────────\n"));

  process.exit(0);
}

// Single request
const { request, response, timing } = await makeRequest(parsed);

computeWidth(request, response);

console.log(formatRequest(request));
console.log(formatResponse(response));
console.log(formatTiming(timing));

saveToHistory({
  method: parsed.method,
  url: parsed.url,
  headers: parsed.headers,
  body: parsed.data,
  timestamp: Date.now(),
});
