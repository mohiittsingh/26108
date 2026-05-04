const fs = require("node:fs");
const path = require("node:path");
const { Log } = require("../logging_middleware");
const { getEvaluationConfig } = require("../logging_middleware/config");
const { getAccessToken } = require("../logging_middleware/authClient");
const { MinHeap } = require("./minHeap");

const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1
};

const outputDirectory = path.join(__dirname, "output");
const outputFile = path.join(outputDirectory, "top10_notifications.json");

function ensureOutputDirectory() {
  fs.mkdirSync(outputDirectory, { recursive: true });
}

function toComparableNotification(notification) {
  return {
    id: notification.ID,
    type: notification.Type,
    message: notification.Message,
    timestamp: notification.Timestamp,
    weight: TYPE_WEIGHT[notification.Type] ?? 0,
    timestampMs: new Date(notification.Timestamp.replace(" ", "T") + "Z").getTime()
  };
}

function comparePriority(left, right) {
  if (left.weight !== right.weight) {
    return left.weight - right.weight;
  }

  if (left.timestampMs !== right.timestampMs) {
    return left.timestampMs - right.timestampMs;
  }

  return left.id.localeCompare(right.id);
}

async function fetchNotifications() {
  await Log("backend", "info", "service", "Fetching notifications for priority inbox");
  const token = await getAccessToken();
  const { baseUrl } = getEvaluationConfig();

  const response = await fetch(`${baseUrl}/notifications`, {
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
      "service",
      `Notification fetch failed with status ${response.status}`
    );
    throw new Error(
      `Notification fetch failed with status ${response.status}: ${errorText}`
    );
  }

  const body = await response.json();
  await Log("backend", "info", "service", "Notifications fetched successfully");
  return Array.isArray(body.notifications) ? body.notifications : [];
}

function findTopNotifications(notifications, limit) {
  const heap = new MinHeap(comparePriority);

  for (const notification of notifications) {
    const comparable = toComparableNotification(notification);

    if (heap.size() < limit) {
      heap.push(comparable);
      continue;
    }

    const currentLowest = heap.peek();

    if (comparePriority(comparable, currentLowest) > 0) {
      heap.replaceRoot(comparable);
    }
  }

  return heap.toSortedArrayDescending();
}

async function main() {
  await Log("backend", "info", "route", "Priority inbox execution started");
  const notifications = await fetchNotifications();
  const top10 = findTopNotifications(notifications, 10);

  ensureOutputDirectory();
  fs.writeFileSync(
    outputFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        notificationCount: notifications.length,
        top10
      },
      null,
      2
    )
  );

  await Log(
    "backend",
    "info",
    "service",
    `Top 10 notifications written to ${outputFile}`
  );

  process.stdout.write(`${JSON.stringify(top10, null, 2)}\n`);
}

main().catch(async (error) => {
  try {
    await Log(
      "backend",
      "fatal",
      "service",
      `Priority inbox failed: ${error instanceof Error ? error.message : String(error)}`
    );
  } catch (_ignored) {
  }

  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
