const { getEvaluationConfig } = require("./config");
const { getAccessToken } = require("./authClient");
const { validateLogInput, normalizeMessage } = require("./validators");

function logLocally(message) {
  process.stderr.write(`[logging_middleware] ${message}\n`);
}

async function Log(stack, level, pkg, message) {
  validateLogInput(stack, level, pkg, message);
  const safeMessage = normalizeMessage(message);

  try {
    const token = await getAccessToken();
    const { baseUrl } = getEvaluationConfig();

    const response = await fetch(`${baseUrl}/logs`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        stack,
        level,
        package: pkg,
        message: safeMessage
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Log request failed with status ${response.status}: ${errorText}`
      );
    }

    const body = await response.json().catch(() => ({}));

    if (body.logID) {
      process.stdout.write(`logID=${body.logID}\n`);
    }
  } catch (error) {
    logLocally(error instanceof Error ? error.message : String(error));
    throw error;
  }
}

module.exports = {
  Log
};
