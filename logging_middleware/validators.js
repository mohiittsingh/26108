const ALLOWED_STACKS = new Set(["backend", "frontend"]);
const ALLOWED_LEVELS = new Set(["debug", "info", "warn", "error", "fatal"]);
const ALLOWED_PACKAGES = new Set([
  "cache",
  "controller",
  "cron_job",
  "db",
  "domain",
  "handler",
  "repository",
  "route",
  "service",
  "auth",
  "config",
  "middleware",
  "utils"
]);

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${fieldName} must be a non-empty string`);
  }
}

function validateLogInput(stack, level, pkg, message) {
  assertNonEmptyString(stack, "stack");
  assertNonEmptyString(level, "level");
  assertNonEmptyString(pkg, "package");
  assertNonEmptyString(message, "message");

  if (!ALLOWED_STACKS.has(stack)) {
    throw new Error(
      `Invalid stack "${stack}". Allowed values: ${Array.from(ALLOWED_STACKS).join(", ")}`
    );
  }

  if (!ALLOWED_LEVELS.has(level)) {
    throw new Error(
      `Invalid level "${level}". Allowed values: ${Array.from(ALLOWED_LEVELS).join(", ")}`
    );
  }

  if (!ALLOWED_PACKAGES.has(pkg)) {
    throw new Error(
      `Invalid package "${pkg}". Allowed values: ${Array.from(ALLOWED_PACKAGES).join(", ")}`
    );
  }
}

function normalizeMessage(message) {
  assertNonEmptyString(message, "message");
  return message.trim().slice(0, 48);
}

module.exports = {
  ALLOWED_STACKS,
  ALLOWED_LEVELS,
  ALLOWED_PACKAGES,
  validateLogInput,
  normalizeMessage
};
