import chalk from "chalk";

const D = chalk.dim;

export async function watchLoop(url, options, intervalSec, makeRequestFn) {
  let previousBody = null;
  let iteration = 1;

  const clear = () => {
    process.stdout.write("\x1b[2J\x1b[H");
  };

  const run = async () => {
    clear();
    const headerLine = `╭─ Watch Mode: ${url} (every ${intervalSec}s) ─`;
    const borderLen = Math.min(56, headerLine.length);
    console.log(chalk.cyan.bold(`  ${'╭' + '─'.repeat(borderLen - 2) + '╮'}`));
    console.log(chalk.cyan.bold(`  │`) + D(`  Iteration #${iteration}  —  ${new Date().toLocaleTimeString()}`) + chalk.cyan.bold(`  │`));
    console.log(chalk.cyan.bold(`  ${'╰' + '─'.repeat(borderLen - 2) + '╯'}`));
    console.log();

    const result = await makeRequestFn(options);
    const currentBody = result.response?.body || "";

    // Show timing
    if (result.timing) {
      console.log(D(`  ⏱  ${result.timing.total}ms total`));
    }

    // Show status
    const status = result.response?.status || 0;
    const statusColor = status < 300 ? chalk.green : status < 400 ? chalk.yellow : chalk.red;
    console.log(statusColor(`  Status: ${status} ${result.response?.statusText || ''}`));
    console.log();

    // Diff
    if (previousBody !== null && currentBody !== previousBody) {
      console.log(chalk.yellow.bold("  ⚠  Response CHANGED since last poll\n"));
      const prevLines = previousBody.split("\n");
      const currLines = currentBody.split("\n");
      const maxLines = Math.min(Math.max(prevLines.length, currLines.length), 30);
      let diffCount = 0;
      for (let i = 0; i < maxLines; i++) {
        if (prevLines[i] !== currLines[i]) {
          diffCount++;
          if (diffCount <= 15) {
            if (prevLines[i] !== undefined) {
              console.log(chalk.red(`  - ${prevLines[i].slice(0, 80)}`));
            }
            if (currLines[i] !== undefined) {
              console.log(chalk.green(`  + ${currLines[i].slice(0, 80)}`));
            }
          }
        }
      }
      if (diffCount > 15) {
        console.log(D(`  ... and ${diffCount - 15} more differences`));
      }
    } else if (previousBody === null) {
      console.log(D("  First response received:"));
      const preview = currentBody.length > 500 ? currentBody.slice(0, 500) + "\n  ..." : currentBody;
      console.log(chalk.white(preview));
    } else {
      console.log(chalk.green("  ✓ No changes detected"));
    }

    if (currentBody) previousBody = currentBody;
    iteration++;
  };

  await run();

  // Return the interval so it can be cleared externally
  const interval = setInterval(async () => {
    await run();
  }, intervalSec * 1000);

  process.on("SIGINT", () => {
    clearInterval(interval);
    clear();
    console.log(D("\n  Watch mode stopped.\n"));
    process.exit(0);
  });
}
