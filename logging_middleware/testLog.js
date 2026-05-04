const { Log } = require("./index");

async function main() {
  await Log("backend", "info", "utils", "test log from middleware");
  process.stdout.write("Logging middleware test completed.\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
