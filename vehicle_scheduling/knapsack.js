function buildKnapsackTable(vehicles, maxCapacity) {
  const itemCount = vehicles.length;
  const dp = Array.from({ length: itemCount + 1 }, () =>
    Array(maxCapacity + 1).fill(0)
  );

  for (let itemIndex = 1; itemIndex <= itemCount; itemIndex += 1) {
    const vehicle = vehicles[itemIndex - 1];

    for (let capacity = 0; capacity <= maxCapacity; capacity += 1) {
      dp[itemIndex][capacity] = dp[itemIndex - 1][capacity];

      if (vehicle.Duration <= capacity) {
        const includeValue =
          dp[itemIndex - 1][capacity - vehicle.Duration] + vehicle.Impact;

        if (includeValue > dp[itemIndex][capacity]) {
          dp[itemIndex][capacity] = includeValue;
        }
      }
    }
  }

  return dp;
}

function reconstructSelection(vehicles, dp, capacity) {
  const selectedVehicles = [];
  let remainingCapacity = capacity;

  for (let itemIndex = vehicles.length; itemIndex > 0; itemIndex -= 1) {
    if (dp[itemIndex][remainingCapacity] !== dp[itemIndex - 1][remainingCapacity]) {
      const vehicle = vehicles[itemIndex - 1];
      selectedVehicles.push(vehicle);
      remainingCapacity -= vehicle.Duration;
    }
  }

  selectedVehicles.reverse();

  const totalDuration = selectedVehicles.reduce(
    (sum, vehicle) => sum + vehicle.Duration,
    0
  );
  const totalImpact = selectedVehicles.reduce(
    (sum, vehicle) => sum + vehicle.Impact,
    0
  );

  return {
    selectedVehicles,
    totalDuration,
    totalImpact,
    unusedHours: capacity - totalDuration
  };
}

function computeSchedules(depots, vehicles) {
  const maxCapacity = depots.reduce(
    (maxValue, depot) => Math.max(maxValue, depot.MechanicHours),
    0
  );
  const dp = buildKnapsackTable(vehicles, maxCapacity);

  return depots.map((depot) => {
    const result = reconstructSelection(vehicles, dp, depot.MechanicHours);

    return {
      depotId: depot.ID,
      mechanicHours: depot.MechanicHours,
      totalDuration: result.totalDuration,
      totalImpact: result.totalImpact,
      unusedHours: result.unusedHours,
      selectedTaskCount: result.selectedVehicles.length,
      selectedTasks: result.selectedVehicles.map((vehicle) => ({
        taskId: vehicle.TaskID,
        duration: vehicle.Duration,
        impact: vehicle.Impact
      }))
    };
  });
}

module.exports = {
  computeSchedules
};
