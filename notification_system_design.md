# Stage 1

## Core actions

The notification platform should support these core actions:

1. Create a notification template or message payload.
2. Send a notification to one student or many students.
3. Persist an in-app notification for later retrieval.
4. Retrieve notifications for a student with filters such as unread, type, and cursor.
5. Mark a notification as read or unread.
6. Register and manage delivery channel preferences.
7. Push real-time notification events to connected clients.
8. Track delivery attempts and final delivery state.

## REST API design

### 1. Create and dispatch a notification

`POST /api/v1/notifications`

Headers:

```json
{
  "Content-Type": "application/json",
  "X-Request-Id": "0d7e8d66-4a2c-4d58-baa5-58ec4f4d74ef"
}
```

Request:

```json
{
  "type": "Placement",
  "title": "New placement opportunity",
  "message": "Company shortlist released",
  "channels": ["IN_APP", "EMAIL"],
  "recipientScope": {
    "mode": "STUDENTS",
    "studentIds": [1042, 1099, 2044]
  },
  "metadata": {
    "company": "Example Corp",
    "batch": "2026"
  },
  "scheduleAt": null,
  "idempotencyKey": "placement-2026-example-corp-round-1"
}
```

Response:

```json
{
  "notificationId": "9b6aa4b4-2b15-4f95-9980-23cc0f166f91",
  "status": "QUEUED",
  "acceptedAt": "2026-05-04T10:30:00.000Z"
}
```

### 2. Get student notifications

`GET /api/v1/students/{studentId}/notifications?status=UNREAD&type=Placement&limit=20&cursor=eyJvZmZzZXQiOjIwfQ==`

Headers:

```json
{
  "Accept": "application/json",
  "X-Request-Id": "f74d3a70-570e-4211-8d8b-a44ac8bd8d94"
}
```

Response:

```json
{
  "items": [
    {
      "notificationId": "9b6aa4b4-2b15-4f95-9980-23cc0f166f91",
      "type": "Placement",
      "title": "New placement opportunity",
      "message": "Company shortlist released",
      "status": "UNREAD",
      "createdAt": "2026-05-04T10:30:00.000Z",
      "readAt": null,
      "metadata": {
        "company": "Example Corp",
        "batch": "2026"
      }
    }
  ],
  "page": {
    "nextCursor": "eyJvZmZzZXQiOjQwfQ==",
    "hasMore": true
  }
}
```

### 3. Mark as read

`PATCH /api/v1/students/{studentId}/notifications/{notificationId}`

Request:

```json
{
  "status": "READ"
}
```

Response:

```json
{
  "notificationId": "9b6aa4b4-2b15-4f95-9980-23cc0f166f91",
  "status": "READ",
  "readAt": "2026-05-04T11:15:00.000Z"
}
```

### 4. Update channel preferences

`PUT /api/v1/students/{studentId}/notification-preferences`

Request:

```json
{
  "emailEnabled": true,
  "inAppEnabled": true,
  "pushEnabled": false,
  "quietHours": {
    "start": "22:00",
    "end": "07:00",
    "timezone": "Asia/Calcutta"
  }
}
```

Response:

```json
{
  "studentId": 1042,
  "updated": true
}
```

### 5. Delivery status lookup

`GET /api/v1/notifications/{notificationId}/deliveries`

Response:

```json
{
  "notificationId": "9b6aa4b4-2b15-4f95-9980-23cc0f166f91",
  "deliveries": [
    {
      "channel": "IN_APP",
      "status": "DELIVERED",
      "attempts": 1,
      "lastAttemptAt": "2026-05-04T10:30:01.000Z"
    },
    {
      "channel": "EMAIL",
      "status": "QUEUED",
      "attempts": 0,
      "lastAttemptAt": null
    }
  ]
}
```

## Real-time mechanism

Use WebSocket or Server-Sent Events for active sessions. The notification service writes each in-app notification to durable storage and then publishes a compact event to a broker topic such as `student.notifications.{studentId}`. A gateway subscribed to that topic pushes the event to connected clients. If the client is offline, it later retrieves missed data through the standard unread notifications API.

# Stage 2

## Recommended persistent storage

I would choose PostgreSQL for the transactional notification system because:

1. notification writes, read-state updates, and idempotency checks are transactional
2. relational modeling for students, notifications, deliveries, and preferences is clear
3. indexing, partitioning, and query planning are mature for high-volume read workloads
4. JSONB can still store flexible metadata without losing schema discipline

## Schema

```sql
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');
CREATE TYPE delivery_channel AS ENUM ('IN_APP', 'EMAIL', 'PUSH');
CREATE TYPE notification_status AS ENUM ('UNREAD', 'READ', 'ARCHIVED');
CREATE TYPE delivery_status AS ENUM ('QUEUED', 'SENDING', 'DELIVERED', 'FAILED');

CREATE TABLE students (
  id BIGINT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(200) NOT NULL
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  type notification_type NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scheduled_at TIMESTAMPTZ NULL,
  idempotency_key VARCHAR(255) NULL UNIQUE
);

CREATE TABLE student_notifications (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES students(id),
  notification_id UUID NOT NULL REFERENCES notifications(id),
  status notification_status NOT NULL DEFAULT 'UNREAD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ NULL,
  UNIQUE (student_id, notification_id)
);

CREATE TABLE notification_deliveries (
  id BIGSERIAL PRIMARY KEY,
  student_notification_id BIGINT NOT NULL REFERENCES student_notifications(id),
  channel delivery_channel NOT NULL,
  status delivery_status NOT NULL DEFAULT 'QUEUED',
  attempts INT NOT NULL DEFAULT 0,
  provider_message_id VARCHAR(255) NULL,
  last_attempt_at TIMESTAMPTZ NULL,
  error_message TEXT NULL,
  UNIQUE (student_notification_id, channel)
);

CREATE TABLE notification_preferences (
  student_id BIGINT PRIMARY KEY REFERENCES students(id),
  email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  quiet_hours_start TIME NULL,
  quiet_hours_end TIME NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Calcutta',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## Example queries

Insert notification:

```sql
INSERT INTO notifications (id, type, title, message, metadata, idempotency_key)
VALUES ($1, $2, $3, $4, $5::jsonb, $6);
```

Fan-out to student notifications:

```sql
INSERT INTO student_notifications (student_id, notification_id)
SELECT UNNEST($1::bigint[]), $2::uuid;
```

Unread notifications fetch:

```sql
SELECT sn.student_id,
       n.id,
       n.type,
       n.title,
       n.message,
       n.metadata,
       sn.created_at,
       sn.read_at
FROM student_notifications sn
JOIN notifications n ON n.id = sn.notification_id
WHERE sn.student_id = $1
  AND sn.status = 'UNREAD'
ORDER BY sn.created_at DESC
LIMIT $2;
```

Mark as read:

```sql
UPDATE student_notifications
SET status = 'READ',
    read_at = NOW()
WHERE student_id = $1
  AND notification_id = $2;
```

## Growth problems and mitigations

Problems at larger volume:

1. large secondary indexes become expensive to maintain
2. unread queries degrade without tight index support
3. hot students or broadcast campaigns produce write spikes
4. full-table scans appear if filters and ordering are not aligned with indexes

Mitigations:

1. add composite indexes targeted to the hottest read paths
2. partition `student_notifications` by time or hashed `student_id`
3. offload fan-out to async workers instead of doing it inline
4. cache the first page of unread notifications for active students

# Stage 3

## Is the earlier query accurate

The earlier query is incomplete if it is simply:

```sql
SELECT *
FROM notifications
WHERE studentID = 1042
  AND isRead = false;
```

It is only accurate if the table actually stores per-student notification rows in the same table. In a normalized design, unread state belongs in a join table like `student_notifications`, not the global `notifications` table.

## Why it is slow

1. `SELECT *` pulls more columns than needed
2. if there is no composite index on `(student_id, status, created_at)`, the database may scan a large portion of the table
3. sorting unread notifications by recency without matching index support can trigger an extra sort
4. with 5,000,000 rows, random I/O and poor selectivity become costly quickly

## Better query

```sql
SELECT sn.notification_id,
       n.type,
       n.title,
       n.message,
       sn.created_at
FROM student_notifications sn
JOIN notifications n ON n.id = sn.notification_id
WHERE sn.student_id = 1042
  AND sn.status = 'UNREAD'
ORDER BY sn.created_at DESC
LIMIT 50;
```

Recommended index:

```sql
CREATE INDEX idx_student_notifications_unread_recent
ON student_notifications (student_id, status, created_at DESC);
```

Likely computation cost:

1. without a suitable index, cost trends toward a large scan plus sort
2. with the composite index, the database can do an index range scan and stop after the limit, which is much closer to logarithmic lookup plus limited row reads

## Should every column be indexed

No. Indexing every column is usually harmful because:

1. inserts and updates become slower due to index maintenance
2. storage usage increases sharply
3. many indexes are never used
4. the optimizer still needs indexes aligned with real query shapes, not blanket coverage

Indexes should be built for actual predicates, ordering, joins, and high-value lookups.

## Query for students with placement notifications in the last 7 days

```sql
SELECT DISTINCT sn.student_id
FROM student_notifications sn
JOIN notifications n ON n.id = sn.notification_id
WHERE n.type = 'Placement'
  AND sn.created_at >= NOW() - INTERVAL '7 days';
```

# Stage 4

## Suggested solutions

### 1. Cache the first page of unread notifications

Store the most recent unread notifications for active students in Redis.

Tradeoff:

1. fast reads and lower database load
2. cache invalidation complexity when read state changes

### 2. Push incremental updates instead of refetching everything

After initial page load, clients should receive new items through WebSocket or Server-Sent Events and only call the API for pagination or refresh recovery.

Tradeoff:

1. much fewer repeated full reads
2. requires connection management and reconnect handling

### 3. Use cursor-based pagination

Avoid repeated offset scans by using a cursor on `(created_at, notification_id)`.

Tradeoff:

1. stable performance as data grows
2. slightly more complex client state

### 4. Denormalize a compact unread feed projection

Maintain a read-optimized table or cache with exactly the fields needed by the inbox.

Tradeoff:

1. faster reads
2. more write-path complexity and consistency work

### 5. Backpressure and request collapsing

If the same student opens multiple pages quickly, collapse duplicate backend fetches and apply short-lived request coalescing.

Tradeoff:

1. lowers burst load
2. modest implementation complexity in the API tier

# Stage 5

## Shortcomings in the proposed implementation

1. it is fully sequential, so 50,000 students will take too long
2. email, DB insert, and app push are tightly coupled in one loop
3. one channel failure in the middle leaves the system partially complete without durable recovery state
4. there is no idempotency, retry policy, dead-letter handling, or campaign tracking
5. the request thread would be blocked for far too long

## What to do after 200 email failures

The system should already have durable delivery records for every recipient and channel. Failed email deliveries stay in `FAILED` or `QUEUED_FOR_RETRY` state and are retried by background workers with exponential backoff. The in-app notification can still remain delivered because channel outcomes should be tracked independently.

## Should DB save and email send happen together

Do not make the external email call part of the same database transaction. Save the campaign, recipient rows, and delivery intents first in one transaction, then let workers process channel delivery asynchronously. This gives durability, retryability, and clearer operational state.

## Revised pseudocode

```text
function notify_all(student_ids, message, type):
    campaign_id = uuid()

    begin transaction
        insert notification(campaign_id, type, message)
        for student_id in student_ids:
            insert student_notification(student_id, campaign_id, status='UNREAD')
            insert delivery(student_id, campaign_id, channel='IN_APP', status='QUEUED')
            insert delivery(student_id, campaign_id, channel='EMAIL', status='QUEUED')
        insert outbox_event(event_type='NOTIFICATION_CREATED', reference_id=campaign_id)
    commit transaction

    return { campaign_id, status: 'ACCEPTED' }

worker process_outbox():
    events = read_unprocessed_outbox_batch()
    for event in events:
        publish jobs to queue for IN_APP and EMAIL deliveries
        mark event processed

worker deliver_in_app(job):
    push_to_app(job.student_id, job.message)
    mark delivery delivered

worker deliver_email(job):
    try:
        send_email(job.student_id, job.message)
        mark delivery delivered
    catch temporary_error:
        increment attempts
        reschedule with backoff
    catch permanent_error:
        mark delivery failed
```

# Stage 6

## Priority logic

Priority is based on:

1. higher notification weight first: `Placement > Result > Event`
2. for the same weight, newer notifications first
3. if both weight and timestamp are equal, use ID as a final deterministic tie-breaker

## Efficient maintenance of top 10

Use a min-heap of size 10 keyed by the composite priority `(weight, timestamp, id)`.

Why this works:

1. each incoming notification is compared against the current lowest-priority item in the heap
2. if the new item is better, it replaces the heap root
3. time complexity is `O(n log 10)`, which is effectively linear for a fixed top 10
4. memory stays bounded at 10 items

## Code approach

The working Stage 6 implementation is in:

`priority_inbox/top10Notifications.js`

It fetches the protected notifications API, computes the top 10 using a min-heap, writes the result to `priority_inbox/output/top10_notifications.json`, and prints the top 10 to standard output.

## Logging usage

All executable code in this repository routes operational logs through the shared middleware:

1. auth and log submission flow use package `auth` and `middleware`
2. vehicle scripts use package `service` and `route`
3. priority inbox execution uses package `service` and `route`
4. failures are reported with level `error` or `fatal`
