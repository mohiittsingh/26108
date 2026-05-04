const fs = require("node:fs");
const path = require("node:path");
const { Log } = require("../logging_middleware");
const { fetchDepots, fetchVehicles } = require("./apiClient");
const { computeSchedules } = require("./knapsack");

const outputDirectory = path.join(__dirname, "output");
const outputFile = path.join(outputDirectory, "vehicle_schedule_results.json");

function ensureOutputDirectory() {
  fs.mkdirSync(outputDirectory, { recursive: true });
}

async function main() {
  await Log("backend", "info", "route", "Vehicle scheduling execution started");

  const depots = await fetchDepots();
  const vehicles = await fetchVehicles();

  await Log(
    "backend",
    "info",
    "service",
    `Preparing schedule for ${depots.length} depots and ${vehicles.length} vehicle tasks`
  );

  const schedules = computeSchedules(depots, vehicles);

  ensureOutputDirectory();
  fs.writeFileSync(
    outputFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        depotCount: depots.length,
        vehicleTaskCount: vehicles.length,
        schedules
      },
      null,
      2
    )
  );

  await Log(
    "backend",
    "info",
    "service",
    `Vehicle scheduling result written to ${outputFile}`
  );

  process.stdout.write(`${JSON.stringify(schedules, null, 2)}\n`);
}

main().catch(async (error) => {
  try {
    await Log(
      "backend",
      "fatal",
      "service",
      `Vehicle scheduling failed: ${error instanceof Error ? error.message : String(error)}`
    );
  } catch (_ignored) {
  }

  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
