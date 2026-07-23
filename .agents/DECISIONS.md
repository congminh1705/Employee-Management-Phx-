# DECISIONS.md

## Decision (2026-07-09)

The implementation roadmap has been reordered to match the official training schedule.

### Reasons

- Frontend integration through PostGraphile should happen before implementing NestJS CRUD APIs.
- Import processing uses a dedicated Raw table instead of Import History.
- Queue (RabbitMQ) is introduced after the import pipeline.

### Impact

Backend architecture is unchanged. Only implementation order has changed.

## Decision (2026-07-10) - Standard Employee Import Template

### Reasons

- Reduce import errors.
- Provide a single import format.
- Avoid inconsistent Excel structures.
- Allow backend validation to remain stable.
- Improve user experience.

### Decision

- The project will provide a downloadable Excel template.
- The backend owns the template.
- The frontend only downloads it.
- The workbook contains two sheets: `Employees` and `Instructions`.
- The column order is fixed.
- Any future change to the template must update this documentation first.

## Decision (2026-07-10) - Task 10 Scope: Complete Employee List API

### Decision

- Task 10 scope has been expanded to include all backend functionality required by the Employee List page (query DTO, search, filtering, sorting and pagination).
- Frontend integration remains a separate task.

## Decision (2026-07-15) - Import Architecture Roadmap Optimization

Future Import development follows this permanent pipeline:

Frontend
↓
Upload API
↓
Producer
↓
RabbitMQ
↓
Consumer
↓
ImportRaw
↓
Cron Validation
↓
Employee

### Reasons

- Clear separation of responsibilities.
- Asynchronous processing.
- Avoid Upload API business logic.
- Easier scaling.
- Enterprise architecture.
- Avoid future refactoring.

### Import Responsibility Rules

Responsibilities are permanently divided as follows.

Upload API
↓

Producer
↓

RabbitMQ
↓

Consumer
↓

ImportRaw
↓

Cron Validation
↓

Employee

The responsibilities of these components MUST NEVER overlap.

Any future feature must follow this architecture.

## Decision (2026-07-15) - Task 17.5: Import Architecture

Documentation-only task. No runtime behaviour changed.

This decision formally records the permanent Import pipeline that Task 17
(Upload API) and every subsequent Import task (18-23) must follow:

Frontend
↓
Upload API
↓
Producer (Task 19)
↓
RabbitMQ
↓
Consumer
↓
ImportRaw
↓
Cron Validation
↓
Employee

### Responsibilities

**Upload API** (Task 17, temporary synchronous)

- receive file
- save file
- create ImportHistory
- return importId

**Producer** (introduced in Task 19 by evolving the Upload API)

- publish queue message ONLY

**Consumer** (Task 20)

- read Excel
- validate template structure
- parse workbook
- insert ImportRaw
- update ImportHistory progress

Consumer MUST NEVER validate business rules or insert Employee.

**Cron Validation** (Task 22)

- duplicate validation
- department validation
- business validation
- email validation
- phone validation
- Employee insertion

**Frontend**

- upload file
- view history
- view progress
- download error file

Frontend MUST NEVER communicate directly with RabbitMQ or PostgreSQL.
Frontend communicates ONLY with NestJS APIs.

## Decision (2026-07-16) - Task 18: RabbitMQ Infrastructure

Infrastructure-only task. No Producer, no Consumer, no message publishing, no message consuming.

### Decision

- Library: `@golevelup/nestjs-rabbitmq` (no existing RabbitMQ library was present; only this one was installed).
- New module `src/modules/rabbitmq/` (`rabbitmq.module.ts`, `rabbitmq.service.ts`, `rabbitmq.constants.ts`) is the single place allowed to manage the RabbitMQ connection, exchange, queue and routing key declarations.
- Connection, exchange name, queue name and routing key all come from `.env` (`RABBITMQ_URI`, `RABBITMQ_EXCHANGE`, `RABBITMQ_IMPORT_QUEUE`, `RABBITMQ_IMPORT_ROUTING_KEY`) — never hardcoded.
- `connectionInitOptions: { wait: false }` was chosen so Nest bootstrap never blocks on / crashes because of RabbitMQ availability; unrelated APIs (Employee, Department, Import) must keep working even if the broker is down. The connection retries in the background.
- `RabbitMQService` only exposes connection status and the configured exchange/queue/routing-key names as helpers for the future Producer (Task 19). It intentionally does not implement `publish`/`consume`.

### Reasons

- Matches the permanent Import pipeline architecture (Decision 2026-07-15): RabbitMQ must exist before Producer/Consumer are implemented.
- Keeps infrastructure and business logic strictly separated, per Import Responsibility Rules.

### Verification note

No Docker/RabbitMQ broker is available in this development environment, so live connection to a running broker could not be verified end-to-end. `nest build` succeeds and the app starts, registers all routes, and resolves DI correctly with `RabbitMQModule` registered; the AmqpConnection logs a connection attempt and retries with `ECONNREFUSED` because no broker is listening. This must be re-verified against the real Docker RabbitMQ instance before Task 19 (Producer) starts publishing.

## Decision (2026-07-16) - Task 21: ImportRaw Status Contract

### Decision

`ImportRaw.status` uses a dedicated, import-level (technical) staging enum — `IMPORT_RAW_STATUS` (`src/modules/import-raw/import-raw-status.ts`):

- `RAW` (0) — reserved default, not assigned by any code path today.
- `PARSE_ERROR` (1) — this row could not be read/parsed from Excel (a technical problem); `error_message` explains why.
- `READY` (2) — this row was staged successfully and is ready for Task 22 (Cron Validation) to business-validate.

This enum is permanently reserved for technical/import-level meaning only. It must never gain business values (`VALID`, `INVALID`, `DUPLICATE`, `SUCCESS`, `FAILED`, etc.) — those belong exclusively to Task 22, which owns a separate business-validation status lifecycle on top of this staging status.

`ImportHistory.total_records` / `success_records` / `failed_records` are now derived from per-row `ImportRaw` staging outcomes (`READY` vs `PARSE_ERROR` counts) rather than always assuming every row succeeded. `ImportHistory.status` still only becomes `FAILED` for structural/file-level failures (missing worksheet, invalid header, unreadable file, DB error); individual row `PARSE_ERROR`s do not fail the whole import, since Task 21 is technical staging only, not business validation.

### Reasons

- A single malformed cell/row should not discard an otherwise-good import batch — per-row granularity keeps the staging table useful even when a few rows have technical issues.
- Task 22 must be able to query `ImportRaw` by `status` + `error_message` + raw column values directly, without reopening the Excel file (see AGENT.md "Future compatibility" for Task 21).
- Keeps the technical (import) status lifecycle and the future business (validation) status lifecycle strictly separate, per Import Responsibility Rules.

## Decision (2026-07-19) - Task 22: Cron Validation schema additions & Consumer exception

### Decision

Two additive columns were introduced, and confirmed with the user before implementation (this task's instructions listed both as things to avoid changing "unless absolutely required"):

- `import_raw.import_history_id` (nullable UUID FK → `import_histories.id`, `onDelete SET NULL`) — `ImportRaw` had no way to identify which import it staged from, making correct per-`ImportHistory` progress/success/failed/pending computation impossible once more than one import has ever run.
- `import_raw.validation_status` (SMALLINT, default 0) — a brand-new, Cron-owned business-validation enum (`IMPORT_RAW_VALIDATION_STATUS`: `PENDING`/`VALID`/`INVALID`), kept strictly separate from `IMPORT_RAW_STATUS` (Task 21's technical staging enum), which per the 2026-07-16 decision above must never gain business values.
- `import_histories.progress` (INTEGER, default 0) — no column existed for it despite AGENT.md's "Progress percentage belongs to `ImportHistory`" rule.

A single, explicitly user-approved one-line exception was made to "Do NOT change Consumer": `ImportConsumerService.handleImportJob()` now stamps `import_history_id: importId` on every `ImportRaw` row it bulk-inserts. No other Consumer behavior changed at the time — it still only staged raw data, performed no business validation, and inserted no `Employee` rows.

The optional per-row `VALIDATING` intermediate status described in TASKS.md/AGENT.md's Cron flow was not implemented — each batch is validated and persisted synchronously within a single cron tick (inside one Sequelize transaction), so there is no externally observable "currently validating" state to represent for an individual row.

### Reasons

- Without `import_history_id`, Cron cannot correctly attribute validated/invalid counts back to the right `ImportHistory` — a real correctness gap, not a style preference.
- Keeps `IMPORT_RAW_STATUS` permanently reserved for technical staging only, per the 2026-07-16 decision — business validation state lives in its own field/enum instead of extending that one.
- All changes are additive (new nullable/defaulted columns only); no existing column, index, or contract was altered.

## Decision (2026-07-19, refinement) - Task 22: Cron owns the query and the ImportHistory lifecycle

### Decision

Following user review, two further refinements were made to the same-day Task 22 implementation above, still without any frontend, API contract, or dashboard change:

- **Cron's query no longer filters on `ImportRaw.status`.** It now selects only `validation_status = PENDING`, ordered by `id ASC`, limit 50. `ImportRaw.status` remains exclusively Consumer-owned (technical staging); Cron reads it only to recognize `PARSE_ERROR` rows, which are carried straight to `validation_status = INVALID` without running business rules (their `error_message` is left as Consumer wrote it). This is a stricter separation than the original implementation, which additionally filtered on `status = READY`.
- **`ImportHistory.status` is now driven entirely by Cron for the validation phase.** `ImportConsumerService`'s post-staging update no longer sets `status` at all (a second, narrow, user-approved exception to "Do NOT change Consumer") — it stays `PROCESSING` (set at the top of `handleImportJob`) until Cron's first batch touching that import moves it to `VALIDATING`, and finally to `SUCCESS` once every `ImportRaw` row belonging to that import has `validation_status != PENDING`. Structural failures are unaffected: `markFailed()` still sets `FAILED` directly, before any `ImportRaw` row for that import exists. Cron skips (does not re-read or re-write) any `ImportHistory` already at a terminal status, which is now the only backward-transition guard needed.

### Reasons

- The original implementation depended on `ImportRaw.status = READY` as a cron filter, which blurred the ownership boundary between Consumer's technical staging status and Cron's business validation status — the user asked for Cron to depend on `validation_status` alone.
- The original implementation could not move `ImportHistory` into `VALIDATING` because Consumer had already advanced it to `SUCCESS` before Cron ever ran, which meant `VALIDATING` was permanently unreachable and the existing Import History frontend's "Đang thẩm định" / progress-% state could never be driven by real backend data. Moving the terminal-status write from Consumer to Cron restores the intended `PROCESSING → VALIDATING → SUCCESS | FAILED` lifecycle end-to-end.

## Decision (2026-07-19) - Task 23: Import Dashboard row model = ImportRaw, not ImportHistory

### Decision

Before implementing Task 23, inspection of the existing `/employees/import-history` frontend (`ImportHistory.tsx`/`useImportHistory.ts`/`data/importHistory.ts`) found it was entirely mock data borrowed from an unrelated accounting-voucher template — its table columns (`code`, `description`, `month`, `accountingDate`, `voucher`, `amountIn`, `amountOut`) have no correspondence to an uploaded Employee Import file. Only the progress banner (`jobStatus`/`progress`) and the four stat cards (total/valid/invalid/pending) already conceptually matched real `ImportHistory` data. This was surfaced to the user rather than assumed.

The user's explicit direction, implemented as-is:
- **One table row = one `ImportRaw` record** (one employee parsed from the uploaded Excel file), not one row per `ImportHistory` (upload/file). The table was **not** repurposed into a file list.
- Row fields: Employee Code, Last Name, First Name, Department, Email, Phone, plus Address filling the one remaining column slot (chosen since it was the only other directly-informative `ImportRaw` field left; the previous 7-column layout was preserved exactly, just relabeled and rebound).
- Row status maps `ImportRaw.validation_status` directly to the existing badge states: `PENDING → "Chờ xử lý"`, `VALID → "Hợp lệ"`, `INVALID → "Không hợp lệ"` (no new status introduced).
- The existing secondary note area under the status badge shows `ImportRaw.error_message` only when `INVALID`; no new error column was added.
- The progress banner, percentage, and the four stat cards continue to come only from `ImportHistory` (`total_records`/`success_records`/`failed_records`/`progress`/`status`), never computed from the current page of `ImportRaw` rows (which would only reflect one page, not the true totals).
- Backend exposes exactly two new endpoints for this: `GET /imports/history/latest` (`ImportHistory` summary) and `GET /imports/history/:id/records` (paginated `ImportRaw` list for that one import). No retry endpoint was added, since the existing frontend does not call one.

### Reasons

- The frontend's pre-existing column set had no meaningful mapping to a per-file import list; repurposing it into a file list (an alternative considered and explicitly rejected) would have required either fabricating meaningless data (e.g. always-zero amount columns) or changing the row's fundamental grain, which is a larger deviation than showing the same shape it already had — a row of a single, granular entity — just with the correct entity (an employee) and correct fields.
- Keeps "Do NOT redesign the frontend" and "Do NOT change any existing UI layout" intact: the table markup, styling, pagination, and search box are byte-for-byte the same structure, only header text and bound fields changed to match real data.
- Progress must come entirely from backend values (Task 22 already computes and maintains `progress`/`success_records`/`failed_records`/`total_records`) — deriving stats from a paginated subset of records would silently produce wrong numbers on any page other than a full unpaginated set.

## Decision (2026-07-19, refinement) - Task 22: Row-by-row processing instead of end-of-batch bulk writes

### Decision

`ImportCronService.processBatch()` no longer collects valid/invalid rows into arrays and writes them all in one transaction at the end. Each of the (up to 50) `ImportRaw` rows fetched per tick is now validated and persisted immediately, one at a time, in the same order as the query:

- A row that resolves to VALID has its `Employee` insert and its `ImportRaw.validation_status = VALID` update performed together inside one per-row transaction (so an `Employee` is never left inserted while its `ImportRaw` row still reads PENDING).
- A row that resolves to INVALID (business validation failure or carried-over `PARSE_ERROR`) gets a single immediate update to `validation_status = INVALID` (with `error_message` set, or preserved untouched for carried-over `PARSE_ERROR` rows).
- `ImportHistory` stats/progress/status (`updateImportHistoryStats`) are recomputed from the database every 10 processed rows within the batch, plus once more unconditionally after the batch finishes (to cover any remainder below 10 and to guarantee the batch's final state is always flushed).

Query shape is unchanged: still `validation_status = PENDING`, ordered by `id ASC`, `LIMIT 50`, still on the existing 5-minute `@Cron` schedule.

### Reasons

- The previous single-end-of-batch transaction caused up to 50 `ImportRaw` rows to flip from PENDING to VALID/INVALID at effectively the same instant, so the Import History frontend's 7-second polling saw large simultaneous jumps instead of the intended gradual, per-employee progression.
- Writing `ImportHistory` after every single row would multiply UPDATE statements by up to 50x per tick for no visible benefit between polls faster than the 7-second frontend interval; a 10-row cadence plus a guaranteed final update balances responsiveness against database load.
- No change to validation rules, validation order, VALID/INVALID outcome, `ImportRaw`/`ImportHistory` schema, the API surface, or the frontend was required or made — this is a persistence-timing change only.

## Decision (2026-07-19, refinement) - Task 23: Employee table becomes a permanent cross-upload history

### Decision

The Import History page's employee table (Task 23) is no longer scoped to the latest `ImportHistory`. It now shows every `ImportRaw` row ever staged, across every upload, newest first — a new upload appends to the table instead of replacing it.

- New endpoint `GET /imports/history/records` (`ImportHistoryQueryService.getAllRecords`) — identical `keyword`/`status`/`page`/`pageSize`/`sortBy`/`sortDirection` query contract and response envelope as `GET /imports/history/:id/records`, but with no `import_history_id` filter and a default order of `created_at DESC` (the old endpoint's default was `id ASC`, which is meaningless for cross-upload ordering since `id` is a random UUID, not sequential).
- `GET /imports/history/:id/records` is unchanged and kept for backward compatibility, since it is still a valid, narrower query (all records for one specific import) even though the frontend no longer calls it.
- `useImportHistory.ts`'s foreground load and background poll now call the new endpoint with no `importId` argument; the progress banner and the four stat cards are untouched and still come exclusively from `GET /imports/history/latest` (the newest `ImportHistory` only).
- No schema change, no migration, no change to Upload API/Producer/Consumer/Cron/RabbitMQ/`ImportRaw` validation/Employee insertion/`ImportHistory` lifecycle, and no frontend layout/component change — only the table's data source query changed.

### Reasons

- The original Task 23 implementation queried `GET /imports/history/:id/records` scoped to the latest `ImportHistory`, which meant every new upload's table view replaced (rather than appended to) the previous upload's rows — the user clarified the intended product behavior is a permanent, ever-growing employee upload history, not a per-upload view.
- Keeping the old per-import endpoint avoids a breaking API change for any other consumer and matches "the old endpoint should remain unless truly unused."
