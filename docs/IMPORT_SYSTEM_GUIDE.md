# Employee Import System — Technical Guide

This is the single technical reference for the Employee Import System (Tasks
4–23). It describes the **current, final architecture** — not how it evolved.
For historical reasoning behind specific decisions, see `.agents/DECISIONS.md`;
for the exhaustive rule set, see `.agents/AGENT.md`; for the exact request/
response contract of every endpoint, see `API_SPEC.md`. This document exists
so a future developer can understand the whole pipeline without reading any
of those three first.

---

## 1. Overview

Importing employees is a fully asynchronous pipeline: the HTTP request that
accepts the uploaded file returns immediately, and the actual parsing and
business validation happen in the background, driven by a queue and a cron
job. No component in the pipeline blocks on another.

```mermaid
flowchart TD
    FE[Frontend: Import Modal] -->|POST /imports/upload| Upload[Upload API]
    Upload -->|creates, status=UPLOADED| IH[(ImportHistory)]
    Upload --> Producer[RabbitMQ Producer]
    Producer -->|publish, status=QUEUED| MQ[[RabbitMQ Exchange/Queue]]
    MQ --> Consumer[RabbitMQ Consumer]
    Consumer -->|status=PROCESSING| IH
    Consumer -->|parse Excel, bulkCreate| Raw[(ImportRaw rows,\nstatus=READY/PARSE_ERROR,\nvalidation_status=PENDING)]
    Cron[Cron Validation: validates\none row at a time, every 5 min] -->|SELECT 50 PENDING rows| Raw
    Cron -->|VALID rows| Emp[(Employee)]
    Cron -->|VALID/INVALID| Raw
    Cron -->|status=VALIDATING → SUCCESS| IH
    IH -->|GET /imports/history/latest| FE2[Frontend: Progress Banner]
    Raw -->|GET /imports/history/records| FE3[Frontend: Employee Table]
```

Each arrow above is owned by exactly one component — no two components ever
write the same field for the same reason (see [Section 10](#10-permanent-rules)).

---

## 2. Project Structure

| Module / File | Responsibility |
|---|---|
| `modules/import/import.controller.ts` | HTTP surface for the whole feature: template download, upload, and the three history/read endpoints. Contains no business logic. |
| `modules/import/import-template.service.ts` | Generates the downloadable `.xlsx` template. Owns the column order (`EMPLOYEE_COLUMNS`) — the single source of truth for the Excel contract. |
| `modules/import/import-upload.service.ts` | Saves the uploaded file, creates one `ImportHistory` row (`UPLOADED`), then hands off to the Producer. Never reads Excel, never validates business rules. |
| `modules/import/import-producer.service.ts` | Publishes exactly one message per upload to RabbitMQ and flips `ImportHistory` to `QUEUED` (or `FAILED` if the publish itself fails). No other responsibility. |
| `modules/import/import-consumer.service.ts` | Subscribes to the RabbitMQ queue, opens/parses the Excel file, bulk-inserts `ImportRaw` rows, and records staging counts. Never validates business rules, never inserts `Employee`. |
| `modules/import/import-cron.service.ts` | The only component allowed to business-validate `ImportRaw`, insert `Employee`, and drive `ImportHistory` through `VALIDATING`/`SUCCESS`. Runs every 5 minutes. |
| `modules/import/import-validation-messages.ts` | Centralized Vietnamese validation message constants used by the Cron. |
| `modules/import/import-history-query.service.ts` | Read-only query layer for the dashboard: latest summary, per-import records, and the permanent cross-upload records list. |
| `modules/import/import-history.model.ts` | Sequelize model for `import_histories`. |
| `modules/import-raw/import-raw.model.ts` | Sequelize model for `import_raw` (no dedicated module — registered directly by `ImportModule`). |
| `modules/rabbitmq/rabbitmq.module.ts` / `rabbitmq.service.ts` | The only place allowed to manage the RabbitMQ connection, exchange, and queue/routing-key declarations. Exposes `publish()` and connection helpers only — no Import-specific logic. |
| `modules/employee/*` | `Employee` model and CRUD API, consumed by Cron for inserts and by the rest of the app independently of Import. |
| `modules/department/*` | `Department` model, used by Cron to resolve a Department **name** (as staged in `ImportRaw`) to a `department_id`. |

---

## 3. Database Design

### `import_histories`

One row per uploaded file — the permanent record of "an upload happened."

| Column | Purpose |
|---|---|
| `id` (UUID) | Primary key, referenced as `importId` everywhere in the API. |
| `file_name`, `stored_file_name`, `file_size` | Original filename (display only), the actual on-disk filename (used by Consumer to reopen the file), and size in bytes. |
| `status` (SMALLINT) | See [Section 4](#4-importhistory-lifecycle). |
| `total_records`, `success_records`, `failed_records` | Aggregate counts, recomputed from `import_raw` by both Consumer (staging counts) and Cron (final validation counts). |
| `progress` (INTEGER) | `round((success + failed) / total * 100)`, owned exclusively by Cron. |

**Relationship:** one `ImportHistory` → many `ImportRaw` (`import_raw.import_history_id`, nullable FK, `ON DELETE SET NULL`).

### `import_raw`

One row per employee parsed from an uploaded Excel file — the permanent
staging table. Every row here is preserved exactly as read from Excel; no
business transformation is ever applied to these column values.

| Column | Purpose |
|---|---|
| `id` (UUID) | Primary key. Random — **not** sequential, so it cannot be used alone to infer insertion order. |
| `employee_code`, `last_name`, `first_name`, `gender`, `date_of_birth`, `start_date`, `phone`, `email`, `address`, `department` | The raw, as-typed Excel values. `department` is always a **name string**, never a resolved id. |
| `status` (SMALLINT) | Consumer-owned **technical staging** status. See [Section 5](#5-importraw-lifecycle). |
| `validation_status` (SMALLINT) | Cron-owned **business validation** status. Deliberately a separate column/enum from `status`. |
| `error_message` | Either a technical parse failure (written by Consumer) or a concatenated business-rule failure (written by Cron), depending on which status field is authoritative for that row. |
| `import_history_id` (UUID, nullable FK) | Which upload this row came from. Nullable so a deleted `ImportHistory` doesn't cascade-delete staged data. |

**Relationship:** many `ImportRaw` → one `Employee` is **not** a foreign key —
a valid row causes a *new, independent* `Employee` insert; there is no link
back from `Employee` to the `ImportRaw` row that produced it.

### `employees`

The real business entity. Only rows Cron considers fully valid ever reach
this table — Consumer and Upload API never insert here. `employee_code` is
unique; `department_id` is a nullable FK to `departments`.

### `departments`

Lookup/master data. `name` is unique and is the only field Cron matches
against (case-insensitively, trimmed) when resolving the `department` string
staged in `import_raw`.

---

## 4. ImportHistory Lifecycle

```mermaid
stateDiagram-v2
    [*] --> UPLOADED: Upload API creates the row
    UPLOADED --> QUEUED: Producer publishes successfully
    UPLOADED --> FAILED: Producer publish throws
    QUEUED --> PROCESSING: Consumer picks up the message
    PROCESSING --> FAILED: Consumer hits a structural error\n(missing worksheet, bad header, unreadable file)
    PROCESSING --> VALIDATING: Cron's first batch touching this import
    VALIDATING --> VALIDATING: more PENDING rows remain
    VALIDATING --> SUCCESS: no ImportRaw row for this import\nis still PENDING
    FAILED --> [*]
    SUCCESS --> [*]
```

| Status | Owner | Meaning |
|---|---|---|
| `UPLOADED` | Upload API | File saved, row created. Nothing has happened yet. |
| `QUEUED` | Producer | Message published to RabbitMQ. |
| `PROCESSING` | Consumer | Consumer is actively reading/parsing the Excel file. Also the status the row **stays at** after Consumer finishes staging (Consumer intentionally no longer writes a terminal status — see [Section 12](#12-common-pitfalls)). |
| `VALIDATING` | Cron | At least one batch has business-validated some of this import's rows, but at least one row is still `PENDING`. |
| `SUCCESS` | Cron | Every `ImportRaw` row for this import has `validation_status != PENDING`. |
| `FAILED` | Producer (publish failure) or Consumer (structural failure only) | Terminal. Cron never sets this and never reads a `FAILED`/`SUCCESS` row again (both are treated as terminal and skipped). |

Status only ever moves forward; once `SUCCESS` or `FAILED`, no component
writes to that row's `status` again.

---

## 5. ImportRaw Lifecycle

`ImportRaw` carries **two independent status fields**, owned by two different
components, and they must never be merged:

```mermaid
flowchart LR
    subgraph "status (Consumer-owned, technical staging)"
    RAW0[RAW\nunused default] -.-> READY
    RAW0 -.-> PARSE_ERROR
    end
    subgraph "validation_status (Cron-owned, business)"
    PENDING --> VALID
    PENDING --> INVALID
    end
```

| Field | Value | Owner | Meaning |
|---|---|---|---|
| `status` | `RAW` (0) | — | Reserved default, never assigned by any code path today. |
| `status` | `PARSE_ERROR` (1) | Consumer | This row's cells could not be read (technical problem, e.g. an unsupported cell type). `error_message` explains why. |
| `status` | `READY` (2) | Consumer | Row was staged successfully; ready for Cron to business-validate. |
| `validation_status` | `PENDING` (0) | Consumer (default at insert) | Not yet business-validated. |
| `validation_status` | `VALID` (1) | Cron | Passed every business rule; a matching `Employee` row now exists. |
| `validation_status` | `INVALID` (2) | Cron | Failed at least one business rule, **or** carried over from `status = PARSE_ERROR` without running any business rule at all. |

Cron's query only ever filters on `validation_status = PENDING` — it never
filters on `status`. It reads `status` for exactly one purpose: a row already
flagged `PARSE_ERROR` is short-circuited straight to `validation_status =
INVALID`, preserving Consumer's original `error_message`, since a row that
couldn't even be parsed has no valid data to business-validate in the first
place.

---

## 6. RabbitMQ

| Concept | Value | Source |
|---|---|---|
| Connection URI | `RABBITMQ_URI` | `.env` |
| Exchange | `RABBITMQ_EXCHANGE`, type `direct` | `.env`, declared in `RabbitMQModule` |
| Queue | `RABBITMQ_IMPORT_QUEUE`, `createQueueIfNotExists: true` | `.env` |
| Routing key | `RABBITMQ_IMPORT_ROUTING_KEY` | `.env` |

Nothing about the exchange/queue/routing-key names is ever hardcoded outside
`RabbitMQModule` — every other component asks `RabbitMQService` for the
current values.

**Producer:** one message per upload, published via
`RabbitMQService.publish(routingKey, payload)`. Payload:

```json
{
  "version": 1,
  "importId": "...",
  "storedFileName": "...",
  "originalFileName": "...",
  "uploadedAt": "..."
}
```

`version` exists so a future breaking payload change can be introduced
without an ambiguous transition period.

**Consumer:** registers its subscription **imperatively**, in
`onModuleInit()`, via `RabbitMQService.getConnection().createSubscriber(...)`,
rather than the library's declarative `@RabbitSubscribe` decorator. See
[Section 12](#12-common-pitfalls) for why.

**Retry behavior / current assumptions:**
- `connectionInitOptions: { wait: false }` — Nest boots and every unrelated
  route stays available even if no broker is reachable at startup;
  `amqp-connection-manager` retries the connection in the background
  indefinitely.
- There is **no dead-letter queue, no requeue-on-failure, and no consumer
  retry logic**. If `handleImportJob` throws, the error is caught inside the
  Consumer itself and the import is marked `FAILED` — the message is not
  redelivered.
- Production deployments should flip `wait` to `true` so the app refuses to
  serve traffic until RabbitMQ is actually reachable (see
  `.agents/AGENT.md` → "RabbitMQ Connection Rules"). This is an environment
  decision, not a code change.

---

## 7. Cron Validation

| Property | Value |
|---|---|
| Schedule | `@Cron(CronExpression.EVERY_5_MINUTES)` |
| Batch size | 50 rows per tick (`SELECT ... WHERE validation_status = PENDING ORDER BY id ASC LIMIT 50`) |
| Overlap guard | An in-memory `isRunning` flag skips an entire tick if the previous one hasn't finished, rather than allowing overlapping runs. |
| Row processing | **Sequential, one row at a time** — not collected and bulk-written at the end. |
| Persistence per row | A `VALID` row's `Employee` insert and its `ImportRaw.validation_status = VALID` update happen together inside one per-row transaction, so an `Employee` can never exist while its source row still reads `PENDING`. An `INVALID` row gets one immediate update. |
| `ImportHistory` refresh cadence | Recomputed from the database every 10 processed rows, plus once more, unconditionally, after the batch finishes. |

**Why this design:**
- **Row-by-row persistence** (instead of one bulk transaction at the end of
  the batch) exists so the frontend's 7-second poll observes individual
  employees transitioning `PENDING → VALID/INVALID` gradually. A single
  end-of-batch write caused up to 50 rows to flip state simultaneously, which
  read as a sudden jump rather than live progress.
- **Every-10-rows `ImportHistory` refresh** (instead of after every row)
  avoids multiplying `ImportHistory` UPDATE statements by up to 50× per tick,
  while still refreshing far more often than the 7-second poll interval can
  even observe. The unconditional final update guarantees the batch's true
  end state is always flushed regardless of where the 10-row cadence lands.
- **50-row batches on a 5-minute schedule** bounds worst-case per-tick load
  and keeps a single tick's duration predictable, at the cost of the last
  partial batch of a large import taking multiple ticks to fully resolve.

---

## 8. API Reference

Full request/response shapes live in `API_SPEC.md`. Purpose only, here:

| Endpoint | Purpose |
|---|---|
| `GET /imports/template` | Downloads the canonical `.xlsx` import template (`employee_import_template_v1.xlsx`). |
| `POST /imports/upload` | Accepts one `.xlsx` file, creates `ImportHistory`, hands off to the Producer. Returns immediately — does not wait for parsing or validation. |
| `GET /imports/history/latest` | Summary of the single most recently uploaded `ImportHistory`. Backs the progress banner and the four stat cards — always the *newest* upload only. |
| `GET /imports/history/records` | Paginated list of **every** `ImportRaw` row ever staged, across all uploads, newest first by default. Backs the employee table — the permanent, cross-upload history. |
| `GET /imports/history/:id/records` | Paginated list of `ImportRaw` rows for one specific `ImportHistory`. Superseded by the endpoint above for the frontend's own use, but kept for backward compatibility. |

---

## 9. Frontend Integration

| Piece | File | Backend API consumed |
|---|---|---|
| Import Modal | `components/employee/ImportModal.tsx` | `GET /imports/template` (download button), `POST /imports/upload` (file picker) |
| Import History page | `components/employee/ImportHistory.tsx` | Pure presentation — receives everything as props from the hook below |
| Data/polling hook | `hooks/useImportHistory.ts` | `GET /imports/history/latest` (banner + stats), `GET /imports/history/records` (table) |

`useImportHistory` deliberately keeps two independent data flows:

- **Summary** (`fetchSummary`) drives `jobStatus`, `progress`, and the four
  stat cards. It always reflects only the *latest* `ImportHistory` — never
  computed from the table's current page.
- **Records** (`fetchRecords`) drives the employee table. It is *not*
  parameterized by any `importId` — it always requests the full,
  cross-upload, paginated/searchable list.

Both are refreshed together on a 7-second interval, but **only while the
latest import is still active** (`UPLOADED`/`QUEUED`/`PROCESSING`/
`VALIDATING`); polling stops automatically once the latest import reaches a
terminal status (`SUCCESS`/`FAILED`), and restarts if a new upload begins.
Polling never resets the user's current keyword, page, or page size.

---

## 10. Permanent Rules

Consolidated from `.agents/AGENT.md` and `.agents/DECISIONS.md` — these hold
regardless of future refactoring:

- `ImportRaw` stores raw Excel values only; no business transformation
  (gender mapping, department name → id, normalization) ever happens before
  Cron.
- The Upload API only uploads: saves the file, creates `ImportHistory`,
  returns `importId`. It never reads Excel, never publishes to RabbitMQ
  directly (that's the Producer's job), never waits for background
  processing.
- The Producer only publishes a queue message. No parsing, no validation.
- The Consumer only stages: reads Excel, validates template *structure*
  (worksheet name + header row), inserts `ImportRaw`. It never business-
  validates and never inserts `Employee`.
- Cron is the **only** component allowed to business-validate, check
  duplicates, resolve Departments, and insert `Employee`.
- `RabbitMQModule` is the only place allowed to manage the RabbitMQ
  connection; Producer/Consumer only ever call `RabbitMQService`.
- The Excel template's column order is permanent and backward-compatible —
  columns are never renamed or reordered, only appended (optional-only) in a
  future version.
- The employee table (`GET /imports/history/records`) shows **all**
  `ImportRaw` rows ever staged, across every upload — never scoped to one
  import.
- The progress banner and stat cards represent the **latest** `ImportHistory`
  only, and are always derived from backend-computed fields
  (`progress`/`total_records`/`success_records`/`failed_records`) — never
  computed client-side from the current page of records.
- `ImportHistory.progress` belongs exclusively to `ImportHistory` — no other
  table stores import progress.
- The frontend communicates only with NestJS APIs — never directly with
  RabbitMQ, PostgreSQL, or PostGraphile.
- Validation error messages written to `ImportRaw.error_message` must always
  be user-facing Vietnamese; the frontend displays them as-is and must never
  translate them.

---

## 11. Environment

| Service | How it runs | Port(s) | Notes |
|---|---|---|---|
| PostgreSQL | Docker (`docker/docker-compose.yml`) | 5432 | |
| RabbitMQ | Docker, `rabbitmq:3-management` | 5672 (AMQP), 15672 (management UI) | Persistent volume `rabbitmq_data`; healthcheck via `rabbitmq-diagnostics ping`. |
| Hasura | Docker | 8080 | Admin console, not used by the Import pipeline directly. |
| PostGraphile | Docker | 5000 | Database GraphQL layer; never called by the frontend directly. |
| NestJS backend | **Host machine** (`npm run start:dev`), not containerized | 5001 | Connects to the above via `localhost:<port>` — this is why every container publishes its port to the host instead of only exposing it internally. |
| Next.js frontend | **Host machine** | 3000 | Calls the backend only, via `NEXT_PUBLIC_API_URL`. |

Backend and frontend are intentionally kept outside Docker during
development; Docker Compose is infrastructure-only.

**Key environment variables** (`employee-management-backend/.env`):

| Variable | Purpose |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Postgres connection. |
| `IMPORT_UPLOAD_DIR` | Where uploaded files are saved and later reopened by the Consumer. |
| `IMPORT_MAX_FILE_SIZE_MB` | Upload size limit enforced by Multer. |
| `RABBITMQ_URI` | Full AMQP connection string. |
| `RABBITMQ_EXCHANGE` / `RABBITMQ_IMPORT_QUEUE` / `RABBITMQ_IMPORT_ROUTING_KEY` | The single source of truth for the messaging topology — never hardcoded elsewhere. |

---

## 12. Common Pitfalls

- **Why the RabbitMQ subscription is registered imperatively, not via
  `@RabbitSubscribe`:** the decorator's options are evaluated at class-
  definition/import time, before `ConfigModule` has loaded `.env` into
  `process.env` — this produced a broken `undefined::undefined::amqpgen`
  subscription in practice. Calling `createSubscriber()` inside
  `onModuleInit()` guarantees config is loaded first.
- **Why `createSubscriber()` is not awaited:** awaiting it synchronously in
  `onModuleInit` was found to block Nest's entire bootstrap indefinitely
  whenever no broker was reachable, defeating the whole point of
  `connectionInitOptions: { wait: false }`. It's called fire-and-forget
  instead; `amqp-connection-manager` re-runs the queued subscription setup
  automatically once a channel connects.
- **Why `ImportHistory.status` is driven by Cron, not Consumer:** the
  original implementation let Consumer set the terminal status right after
  staging, which meant `ImportHistory` reached `SUCCESS` before Cron ever ran
  — making `VALIDATING` permanently unreachable and disconnecting the
  frontend's progress banner from what Cron was actually doing. Consumer now
  leaves the row at `PROCESSING`; only Cron moves it to `VALIDATING`/
  `SUCCESS`.
- **Why `ImportRaw.status` and `validation_status` are two separate
  fields/enums:** `status` is Consumer's technical staging outcome (could the
  file even be parsed?); `validation_status` is Cron's business outcome (does
  this data satisfy business rules?). Merging them would blur which
  component owns which failure mode, and `IMPORT_RAW_STATUS` was explicitly
  decided to remain permanently technical-only.
- **Why the employee table no longer filters by `import_history_id`:** the
  original Task 23 implementation showed only the latest upload's rows, so
  every new upload's table view *replaced* the previous one instead of
  extending it — the intended product behavior is a permanent, ever-growing
  history.
- **Why the default sort is `created_at DESC, id DESC`, not just
  `created_at DESC`:** rows inserted in the same batch (a whole file's worth
  of `ImportRaw`, or a whole Cron tick) can share an identical `created_at`
  timestamp. Sorting on that column alone is not a stable order — Postgres is
  free to return ties in a different sequence on every request, which made
  the table appear to reshuffle rows on refresh even though nothing had
  changed. `id` (unique per row) breaks every tie deterministically. `id`
  alone was not used as the *primary* sort key because it's a random UUID
  with no relationship to insertion order.
- **Why Cron processes rows one at a time instead of one bulk transaction per
  batch:** see [Section 7](#7-cron-validation) — this is a deliberate,
  user-requested UX property (gradual visible progress), not an oversight.

---

## 13. Future Work

- **Containerize the backend and frontend.** Every service in
  `docker-compose.yml` today is infrastructure-only; the app still relies on
  `localhost` to reach containers. A `backend`/`frontend` service with
  container-network hostnames would enable one-command startup, at the cost
  of environment-specific config for `DB_HOST`/`RABBITMQ_URI`.
- **Push-based updates instead of polling.** The frontend's 7-second interval
  is simple and robust but not instantaneous; a WebSocket or SSE channel
  could replace it for closer-to-real-time progress.
- **A real retry mechanism.** Neither RabbitMQ nor the Consumer currently
  retries a failed message (no dead-letter queue, no requeue). A structural
  failure today requires a brand-new upload.
- **Audit logging.** There is currently no record of *who* uploaded a file or
  *who* (if anyone) re-triggers processing.
- **Import cancellation.** Once queued, an import runs to completion; there
  is no way to cancel an in-flight import.
- **Production RabbitMQ connection mode.** Flip `connectionInitOptions.wait`
  to `true` in production so the app refuses traffic until the broker is
  actually reachable, instead of the development-friendly `wait: false`.
