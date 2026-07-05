import chalk from "chalk";
import { createInterface } from "readline";

const B = { tl: "┌", tr: "┐", bl: "└", br: "┘", h: "─", v: "│" };
const D = chalk.dim;

function showReplBanner() {
  console.log();
  console.log(D(`${B.tl}${B.h.repeat(44)}${B.tr}`));
  console.log(D(`${B.v}`) + chalk.cyan.bold("  zcurl Interactive REPL") + " ".repeat(14) + D(`${B.v}`));
  console.log(D(`${B.v}`) + D("  Type a URL or command. 'help' for commands.") + " ".repeat(4) + D(`${B.v}`));
  console.log(D(`${B.bl}${B.h.repeat(44)}${B.br}`));
  console.log();
}

export function startRepl(makeRequest) {
  showReplBanner();

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.cyan("zcurl> "),
  });

  rl.prompt();

  rl.on("line", async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }
    if (input === "exit" || input === "quit" || input === "q") { rl.close(); return; }

    if (input === "help") {
      console.log(D("\n  Commands:"));
      console.log("    <url>              — GET request");
      console.log("    -X POST <url> ...  — any zcurl command");
      console.log("    clear              — clear screen");
      console.log("    exit/quit/q        — exit REPL\n");
      rl.prompt();
      return;
    }

    if (input === "clear") {
      process.stdout.write("\x1b[2J\x1b[H");
      showReplBanner();
      rl.prompt();
      return;
    }

    try {
      // Parse as zcurl command or bare URL
      const argv = input.startsWith("-")
        ? input.split(/\s+/)
        : input.startsWith("http")
          ? input.split(/\s+/)
          : ["https://" + input];

      const { parseArgs } = await import("./args.js");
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
