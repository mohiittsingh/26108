const { getEvaluationConfig } = require("../logging_middleware/config");
const { getAccessToken } = require("../logging_middleware/authClient");
const { Log } = require("../logging_middleware");

async function fetchProtectedResource(path, packageName, successMessage) {
  await Log("backend", "info", packageName, `Fetching ${path}`);
  const token = await getAccessToken();
  const { baseUrl } = getEvaluationConfig();

  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    await Log(
      "backend",
      "error",
      packageName,
      `Request failed for ${path} with status ${response.status}`
    );
    throw new Error(
      `Protected request failed for ${path} with status ${response.status}: ${errorText}`
    );
  }

  await Log("backend", "info", packageName, successMessage);
  return response.json();
}

async function fetchDepots() {
  const body = await fetchProtectedResource(
    "/depots",
    "service",
    "Depot list fetched successfully"
  );
  return Array.isArray(body.depots) ? body.depots : [];
}

async function fetchVehicles() {
  const body = await fetchProtectedResource(
    "/vehicles",
    "service",
    "Vehicle task list fetched successfully"
  );
  return Array.isArray(body.vehicles) ? body.vehicles : [];
}

module.exports = {
  fetchDepots,
  fetchVehicles
};
