export function formatJson(obj) {
  try {
    return JSON.stringify(obj, null, 2);
  } catch {
    return String(obj);
  }
}

export function contentType(headers) {
  const ct = headers?.["content-type"] || headers?.["Content-Type"] || "";
  if (ct.includes("json")) return "json";
  if (ct.includes("html")) return "html";
  if (ct.includes("xml")) return "xml";
  if (ct.includes("form")) return "form";
  return "text";
}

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
