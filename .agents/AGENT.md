# AGENT.md

## Project Status

- Backend Bootstrap: Complete
- Employee Model: Complete
- Department Model: Complete
- ImportRaw Migration: Complete
- ImportRaw Model: Complete
- Model Associations: Complete
- Employee Module: Complete
- Employee Service: Complete
- Employee Controller: Complete
- Employee List API (Task 10): Complete
- Employee Detail API (Task 11): Complete
- Create Employee API (Task 12): Complete
- Update Employee API (Task 13): Complete
- Frontend Integration - Employee List (Task 14): Complete
- Employee List API Completion & Frontend Compatibility (Task 14.1): Complete
- Employee List Frontend Completion (Task 14.2): Complete
- Department Lookup API (Task 14.3): Complete
- Backend Bootstrap & Runtime Verification (Task 14.4): Complete
- Frontend Integration - Employee Add/Edit (Task 15): Complete
- Employee CRUD Completion & UI Fixes (Task 15.5): Complete
- Excel Template (Task 16): Complete
- Import Upload API (Task 17): Complete
- Import Architecture (Task 17.5): Complete
- RabbitMQ Infrastructure (Task 18): Complete
- Import Producer (Task 19): Complete
- Import Consumer (Task 20): Complete
- ImportRaw Processing (Task 21): Complete
- Cron Validation (Task 22): Complete
- Import Dashboard (Task 23): Complete

## Current Focus

All roadmap tasks (16-23) are complete. No task is currently in progress.

## Next Tasks

Refer to TASKS.md for the full roadmap.

**Note (Task 18):** RabbitMQ infrastructure is prepared. `RABBITMQ_URI`, `RABBITMQ_EXCHANGE`, `RABBITMQ_IMPORT_QUEUE`, `RABBITMQ_IMPORT_ROUTING_KEY` are the single source of truth in `.env`. Connection uses `connectionInitOptions: { wait: false }` so Nest still boots (and all unrelated APIs stay available) when no broker is reachable.

**Note (Task 19, refined):** `POST /imports/upload` now publishes exactly one RabbitMQ message (`{ version: 1, importId, storedFileName, originalFileName, uploadedAt }`) to `RABBITMQ_EXCHANGE` using `RABBITMQ_IMPORT_ROUTING_KEY`. `ImportController` stays thin and only calls `ImportUploadService.processUpload(file)`, which owns the complete upload workflow: create `ImportHistory` → invoke `ImportProducerService` (`src/modules/import/import-producer.service.ts`) → return the final `ImportHistory`. The Controller never calls `ImportProducerService` directly. `ImportProducerService` depends on `RabbitMQService` (Task 18) through DI. On successful publish, `ImportHistory.status` moves `UPLOADED → QUEUED`; on publish failure it moves to `FAILED` and the endpoint returns an API_SPEC error response. `RabbitMQService` has one generic `publish(routingKey, payload)` helper (still no business logic, still exchange/queue/routing-key agnostic of Import semantics). Neither a live RabbitMQ broker nor PostgreSQL is available in this development environment, so the full publish path could not be exercised end-to-end here (upload requests fail earlier, at ImportHistory creation, with `SequelizeConnectionRefusedError` — a pre-existing environment limitation, see Task 14.4).

**Note (Task 20):** `ImportConsumerService` (`src/modules/import/import-consumer.service.ts`) is the only component allowed to open/read/parse Excel and create `ImportRaw` rows. On receiving an `ImportJobMessage`, it moves `ImportHistory` `QUEUED → PROCESSING`, opens the uploaded file from `IMPORT_UPLOAD_DIR` via `exceljs`, validates the `Employees` worksheet exists and its header row exactly matches `EMPLOYEE_COLUMNS` (exported from `import-template.service.ts`, the single source of truth for column order), parses non-empty rows into `ImportRaw` from each cell's underlying `.value` (not the display-formatted `.text`), converted to a string only for persistence (string kept byte-for-byte with no trimming — leading/trailing/internal whitespace is preserved exactly as imported, number/boolean via `String()`, `Date` as `YYYY-MM-DD`, null/undefined as `""`, with minimal safe fallback handling for formula/rich-text/hyperlink cells) — no business conversion, no normalization, then sets `ImportHistory` to `SUCCESS` (see Task 21 for how `total_records`/`success_records`/`failed_records` are computed) or `FAILED` (worksheet missing, header invalid, file-open/parse/DB error) — `VALIDATING` is intentionally never used (reserved for Task 22). It performs no business validation, no duplicate/department/email checks, and never inserts `Employee`.

Subscription is registered imperatively in `onModuleInit()` via `RabbitMQService.getConnection().createSubscriber(...)` (reusing `RabbitMQService` from Task 18 for exchange/queue/routing-key names), fire-and-forget (not awaited) — the declarative `@RabbitSubscribe` decorator was tried first but its options are evaluated at class-definition/import time, before `ConfigModule` loads `.env` into `process.env`, which produced an `undefined::undefined::amqpgen` subscription; awaiting `createSubscriber()` synchronously in `onModuleInit` was also tried and found to block Nest bootstrap indefinitely while no broker is reachable. The fire-and-forget call preserves the `wait: false` intent (Task 18) — Nest boots immediately, and `amqp-connection-manager` re-runs the queued setup automatically once a channel connects.

**Note (Task 22, refined 2026-07-19):** `ImportCronService` (`src/modules/import/import-cron.service.ts`) is the only component allowed to business-validate `ImportRaw`, insert `Employee`, touch `ImportRaw.validation_status`, and (as of this refinement) drive `ImportHistory.status` through `VALIDATING`/`SUCCESS`. It runs on a `@Cron(CronExpression.EVERY_5_MINUTES)` handler (package `@nestjs/schedule`; `ScheduleModule.forRoot()` registered in `app.module.ts`), guarded by an in-memory `isRunning` flag so overlapping ticks are skipped rather than double-processing.

**Query (refined):** Cron now selects up to 50 rows using **only** `validation_status = PENDING`, ordered by `id ASC` — it no longer filters on `ImportRaw.status` at all. `ImportRaw.status` stays a Consumer-owned technical staging field that Cron only *reads*: rows with `status = PARSE_ERROR` are short-circuited straight to `validation_status = INVALID` (preserving Consumer's original `error_message` untouched) without running any business rule, since they never had valid parsed data to validate in the first place. Everything else in the batch goes through full business validation as before.

Two additive schema changes were required and were explicitly confirmed with the user before implementation (see DECISIONS.md 2026-07-19 entries):
- `import_raw` gained `import_history_id` (nullable UUID FK → `import_histories.id`) and `validation_status` (SMALLINT, default 0). `IMPORT_RAW_STATUS` (Task 21) was **not** touched — it remains technical-staging-only, per the permanent Task 21 decision. Business validation state lives in the new, separate `IMPORT_RAW_VALIDATION_STATUS` enum (`import-raw-validation-status.ts`): `PENDING(0)`, `VALID(1)`, `INVALID(2)`. The optional `VALIDATING` intermediate per-row state described in TASKS.md was intentionally omitted — each batch is validated and persisted synchronously within one cron tick, so there is no observable "in-between" state to represent for an individual row.
- `import_histories` gained `progress` (INTEGER, default 0), since "Progress percentage belongs to ImportHistory. No other table may store import progress" and no such column previously existed.
- `ImportConsumerService` required two narrow, explicitly user-approved exceptions to the "Do NOT change Consumer" rule: (1) `bulkCreate` stamps `import_history_id: importId` on every inserted row (needed so Cron can attribute stats to the right import); (2) Consumer's post-staging `ImportHistory` update **no longer sets `status`** — it now only writes `total_records`/`success_records`/`failed_records` (still Task 21's technical staging counts, immediately overwritten by Cron's first validation pass) and leaves `status` at whatever it already was (`PROCESSING`, set at the very start of `handleImportJob`). Consumer still never validates business rules and never inserts `Employee`; `markFailed()` (structural failures only — missing worksheet/invalid header/read errors) is untouched and still sets `FAILED` directly, since those failures happen before any `ImportRaw` row exists.

**ImportHistory lifecycle (refined):** `UPLOADED → QUEUED → PROCESSING (Consumer) → VALIDATING (Cron, first batch touching this import) → SUCCESS (Cron, once every ImportRaw row for that import has validation_status != PENDING) | FAILED (Consumer, structural failure only)`. On every batch, for each distinct `import_history_id` represented, Cron recomputes `total_records`/`success_records` (`VALID` count)/`failed_records` (`INVALID` count, which now includes both business-invalid and carried-over `PARSE_ERROR` rows)/`progress` (`round((success+failed)/total*100)`), and sets `status = SUCCESS` if no `PENDING` rows remain for that import, otherwise `VALIDATING`. `ImportHistory` rows already at a terminal status (`SUCCESS`/`FAILED`) are skipped entirely (no re-read of counts, no status write) — this is the sole backward-transition guard now needed, since Consumer no longer pre-empts the terminal state.

Business rules implemented (only for fields that are provided — Employee Code/Last Name/First Name are the only DB-level `NOT NULL` fields and are always required; everything else is optional-but-validated-when-present, matching the underlying `Employee` model's actual nullability): Employee Code/Last Name/First Name required; Gender must be exactly `"Nam"` (→1) or `"Nữ"` (→0) when present; Phone must match `/^\+?[0-9]{8,15}$/` when present (no exact format is specified anywhere in the project's source-of-truth docs); Email must pass `class-validator`'s `isEmail` when present; Department (matched case-insensitively by trimmed name) must exist when present; Date of Birth/Start Date must be `YYYY-MM-DD` when present, Date of Birth cannot be in the future, Start Date cannot precede Date of Birth; duplicate Employee Code/Email/Phone are checked both against existing `Employee` rows (one batched query) and within the same batch. Invalid rows get `validation_status = INVALID` with all violated rules concatenated into `error_message` (`; `-joined). Valid rows are bulk-inserted into `Employee` and marked `validation_status = VALID`, all inside one Sequelize transaction per batch (insert + raw-row updates + `ImportHistory` stat/status updates) so a crash mid-batch can never insert an `Employee` without marking its source row, or vice versa.

Neither PostgreSQL nor a live RabbitMQ broker is available in this development environment (same pre-existing limitation as Tasks 14.4/19/20/21), so the actual batch-processing query → validate → insert → lifecycle-transition path could not be exercised end-to-end. `nest build` succeeds, and the app boots with `ScheduleModule`, `ImportCronService` DI, and all existing routes intact; `GET /departments` reproduces the same `SequelizeConnectionRefusedError` seen in prior tasks, confirming this is an environment limitation and not a regression.

**Note (Task 23):** This is an integration-only task — no new dashboard, no UI redesign, no changes to Upload/Producer/Consumer/Cron/RabbitMQ/Employee APIs. Two new read-only endpoints were added to the existing `ImportController` (`src/modules/import/import-history-query.service.ts` owns the query logic):
- `GET /imports/history/latest` — returns the most recently created `ImportHistory` as a summary object (`importId`, `fileName`, `status` label, `progress`, `totalRecords`, `successRecords`, `failedRecords`, timestamps). `data` is `null` if no import exists yet.
- `GET /imports/history/:id/records` — paginated `ImportRaw` rows for that one import (`keyword`/`status`/`page`/`pageSize`/`sortBy`/`sortDirection`), returned in the standard Pagination Response format. Each item maps `ImportRaw` → `{ id, employeeCode, lastName, firstName, department, email, phone, address, status, note }`, where `status` is `IMPORT_RAW_VALIDATION_STATUS` mapped to `'valid'|'invalid'|'pending'` and `note` is `error_message` only when `status = 'invalid'` (`null` otherwise).

Both were documented in API_SPEC.md under "Import Endpoints".

The existing `/employees/import-history` frontend page (`ImportHistory.tsx` + `useImportHistory.ts`) was, before this task, entirely mock data from an unrelated accounting-voucher template (fields like `code`/`voucher`/`amountIn`/`amountOut`, no relationship to Employee Import at all) — the only pieces that already conceptually matched real `ImportHistory` data were the progress banner (`jobStatus`/`progress`, showing "Đang thẩm định X%"/"Hoàn thành thẩm định") and the four stat cards (total/valid/invalid/pending). This mismatch was surfaced to the user before any change was made; the user directed (and this is the design implemented): **one table row = one `ImportRaw` record** (one employee from the uploaded file), not a list of `ImportHistory` files. Since the page has no import id in its route, `useImportHistory.ts` fetches `GET /imports/history/latest` once, then paginates `GET /imports/history/:id/records` using that id whenever keyword/page/pageSize change (same `AbortController`/`setKeyword`-resets-page pattern as `useEmployees.ts`). `src/data/importHistory.ts` (the mock array) was deleted, matching this project's established convention of removing mock data once a page is wired to a real API (the same was done for `src/data/employees.ts` in Task 14).

Because the table's original columns (Mã đối tượng/Diễn giải/Nộp phí tháng/Ngày hạch toán/Số chứng từ/Số thu/Số chi) had no employee-import meaning, their header text and bound fields were updated in place — same table markup, same styling, same pagination/search — to show Employee Code/Last Name/First Name/Department/Email/Phone/Address respectively. `src/types/importHistory.ts` was updated to this new field shape. The stats cards and progress banner now read from the hook's `stats`/`progress`/`jobStatus` (sourced from the `/latest` summary) instead of being computed client-side from the current page of records — this was necessary for correctness once records became server-paginated (a page-local `.filter()` count would only reflect the visible page, not the true totals), and also satisfies "progress must come entirely from backend values." The existing status badges (Hợp lệ/Chờ xử lý/Không hợp lệ) and the existing secondary note text area are unchanged mechanically — they already keyed off `item.status`/`item.note`, which now come from `validation_status`/`error_message` instead of the old mock fields, with no new column added. The Year/Month/Period dropdowns are left in place, visually unchanged, but are no longer wired to any filtering logic (their backing accounting fields no longer exist) — removing them was judged out of scope ("no layout changes"); only the keyword search box is live, feeding `keyword` to the records endpoint.

Neither PostgreSQL nor a live RabbitMQ broker is available in this development environment (same limitation as Tasks 14.4/19/20/21/22), so the endpoints could not be exercised against real data end-to-end. `nest build` succeeds, the backend boots with both new routes mapped (`GET /imports/history/latest`, `GET /imports/history/:id/records`) and no DI errors. `npm run build` (frontend, Next.js/Turbopack) succeeds with no type errors; `npm run dev` was started and `GET /employees/import-history` returned `200` (page renders with `summary`/`records` empty, since `/imports/history/latest` itself fails locally with the same pre-existing `SequelizeConnectionRefusedError` — the hook already falls back to an empty `summary`/`records` state on any fetch failure, so the page does not crash).

**Note (Task 21):** `ImportRaw` rows now carry an import-level (technical) staging status from `IMPORT_RAW_STATUS` (`src/modules/import-raw/import-raw-status.ts`): `RAW` (0, unused default), `PARSE_ERROR` (1), `READY` (2). In `ImportConsumerService.parseRows()`, each non-empty Excel row is parsed inside its own try/catch: on success the row is staged with `status = READY`, `error_message = null`; if reading that row's cells throws, the row is still inserted into `ImportRaw` with `status = PARSE_ERROR` and `error_message` describing the technical failure (e.g. unreadable/unsupported cell) — a single bad row no longer fails the whole import. `ImportHistory.total_records` = all staged rows, `success_records` = count of `READY` rows, `failed_records` = count of `PARSE_ERROR` rows; `ImportHistory.status` still only becomes `FAILED` for structural/file-level problems (missing worksheet, invalid header, unreadable file, DB error) — per-row `PARSE_ERROR`s still result in `ImportHistory.status = SUCCESS` once staging finishes, since Task 21 is technical staging only, not business validation. `IMPORT_RAW_STATUS` must never gain business values (`VALID`/`INVALID`/`DUPLICATE`/etc.) — those belong exclusively to Task 22 (Cron Validation), which is expected to query `ImportRaw` by `status`/`error_message`/raw column values directly, without reopening the Excel file. Neither a live RabbitMQ broker nor PostgreSQL is available in this development environment, so the actual message-consume → parse → insert path (Tasks 20 and 21) could not be exercised end-to-end here; only Nest bootstrap/DI and `nest build` were verified. This must be verified end-to-end against the real Docker RabbitMQ + PostgreSQL before Task 22 (Cron Validation) begins.

**Note:** `POST /imports/upload` (Task 17) is intentionally synchronous and temporary. It only receives the file, saves it to `IMPORT_UPLOAD_DIR` (default `uploads/imports/`, configurable via `.env`), and creates an `ImportHistory` row. Task 19 will evolve it into a Producer that publishes a queue message instead of doing nothing further.

**Note:** Frontend must communicate with NestJS APIs only. PostGraphile is used as the database GraphQL layer and is not called directly by the frontend in the final architecture.

**Ports:** PostGraphile runs on `http://localhost:5000`. NestJS runs on `http://localhost:5001` (backend `PORT=5001` via `.env`). The frontend calls NestJS only, via `NEXT_PUBLIC_API_URL` (`http://localhost:5001`). CORS on the NestJS app allows the frontend origin `http://localhost:3000`.

**Note:** Task 10 now represents the complete backend API for the Employee List page, including query DTO, search, filtering, sorting and pagination. Task 14 is frontend integration only and must not modify backend business logic.

All implementation must follow the rules defined in TASKS.md.

## Task Execution Rules

- TASKS.md defines the implementation order.
- Never skip tasks unless explicitly instructed by the user.
- Integration Tasks (F*) are temporary and do not replace backend tasks.
- Backend tasks and Integration tasks are tracked independently.
- Never change the task order without explicit user approval.

## Implementation Rules

- Every POST and PUT API must implement DTOs using class-validator. Controllers must never accept untyped request bodies. DTO implementation is mandatory and is part of the task completion criteria.

## Business Rules

### Employee Import Template

- The Import feature MUST always start with downloading an Excel template.
- The backend is responsible for generating or returning the template.
- The frontend must never hardcode the Excel template.
- The template format becomes part of the project specification.

**Template filename:** `employee_import_template_v1.xlsx`
**Workbook title:** `Employee Import Template v1`

The workbook contains exactly ONE worksheet, `Employees`.

Columns (in order):

1. Employee Code
2. Last Name
3. First Name
4. Gender
5. Date of Birth
6. Start Date
7. Phone
8. Email
9. Address
10. Department

The first row is the header (bold, centered, frozen). Rows after the header are user input.

The Department column value is the Department Name (never a UUID or Department Code).

Last Name / First Name follow the Employee table convention (e.g. Last Name `Nguyễn Văn`, First Name `A`), not a literal surname/given-name split.

This template specification is considered the Source of Truth. Future import implementations MUST follow this structure unless the specification is officially updated.

## Development Rules

### Package Installation Rules

Packages must be installed only when they are required for the CURRENT task.

Before installing any package, the agent MUST:

1. Check whether the package already exists in package.json.
2. If it already exists, use the existing package.
3. If it does not exist and is required to complete the current task, install ONLY that package.
4. Never install packages for future tasks.
5. Never install optional libraries "just in case".
6. Never upgrade package versions unless explicitly requested.
7. Never remove or replace existing packages unless explicitly requested.
8. Every newly installed package must be listed in the final report together with the reason why it was required.
9. The implementation must continue after installation. Installing dependencies alone does NOT complete a task.
10. A task can only be reported as completed after:
    - implementation is finished;
    - build/compile verification passes;
    - all required code changes are completed.

This rule is permanent and must be followed for every future task.

## Schema & Implementation Rules

The agent is an IMPLEMENTER, not the project architect.

The agent MUST implement only what is explicitly defined by the project documentation.

The following are considered the Source of Truth:

1. Existing database migrations
2. TASKS.md
3. AGENT.md
4. DECISIONS.md
5. Explicit user instructions

### Database Schema Rules

The agent MUST NOT invent:

- database columns
- default values
- enum values
- indexes
- unique constraints
- foreign keys
- relationships
- table names
- column names
- data types
- cascade rules

unless they are explicitly defined by one of the project's Source of Truth.

If a schema detail is missing, the agent must report the missing specification instead of making assumptions.

### Implementation Rules

The agent MUST:

- implement only the current task;
- avoid redesigning the project;
- avoid architecture changes;
- avoid modifying unrelated files;
- avoid future-task implementation;
- avoid adding "nice-to-have" features.

### Package Installation Rules

Packages may be installed ONLY when required for the CURRENT task.

Before installing any package the agent MUST:

1. Check package.json.
2. Reuse existing packages whenever possible.
3. Install ONLY the package required for the current task.
4. Never install packages for future tasks.
5. Never install optional libraries.
6. Never upgrade package versions unless explicitly requested.
7. Never remove packages unless explicitly requested.
8. Every installed package must be listed in the final report together with the reason it was required.

### Task Completion Rules

A task is NOT complete after generating code.

A task is complete ONLY after:

- implementation finished;
- compilation/build succeeds;
- no new compile errors;
- all task requirements implemented.

### Final Report Rules

Every implementation task must finish with the following sections.

1. Modified files
2. What was implemented
3. Build verification
4. Verification Checklist

The Verification Checklist MUST contain:

- ✓ Scope limited to the current task
- ✓ Migration matches Model (if applicable)
- ✓ Model matches Migration (if applicable)
- ✓ Associations verified (if applicable)
- ✓ Build passed
- ✓ No unrelated files modified
- ✓ No undocumented schema changes
- ✓ No undocumented default values
- ✓ No undocumented enum values
- ✓ No undocumented constraints

### Important

These rules are permanent.

They apply to every future implementation task.

The agent must always follow them unless an explicit user instruction overrides them.

## Service Layer Rules

The Service layer is responsible only for business logic and data access.

Controllers and Services must have clear responsibilities.

### Controller responsibilities

- Receive HTTP requests.
- Validate route parameters.
- Call Service methods.
- Return HTTP responses.
- Never contain business logic.
- Never access the database directly.

### Service responsibilities

- Implement ONLY the business logic required by the current task.
- Access the database using the project's existing data-access pattern.
- Return domain data to the Controller.
- Never access Request or Response objects.
- Never call Express APIs.
- Never contain HTTP routing logic.
- Never return HTTP responses directly.

### For the current implementation stage

- Services may return Sequelize model objects directly until DTO tasks begin.
- DTO mapping will be implemented only in the dedicated DTO tasks.
- Services must not implement future business rules.
- Services must not implement validation belonging to future tasks.
- Services must not implement pagination, filtering or sorting unless the current task explicitly requires them.

### Architecture Rules

The agent MUST NOT:

- move business logic into Controllers;
- duplicate business logic between Controller and Service;
- access Sequelize models directly from Controllers;
- redesign the architecture;
- introduce Repository, Mapper or other patterns unless explicitly required by the roadmap.

#### DTO Organization

Each module owns its own dto/ directory.

All DTOs belonging to a module must be placed inside:

src/modules/<module>/dto/

Do not place DTOs directly beside controllers or services.

### Implementation Rules

For every future task:

- Implement ONLY the current task.
- Do not anticipate future tasks.
- Do not create placeholder methods.
- Do not create empty classes "for later".
- Do not generate unused code.

### Important

These rules are permanent.

They apply to every future implementation task unless explicitly overridden by the user.

## API Contract Rules

API_SPEC.md is the single source of truth for every backend API contract.

Future implementation tasks MUST follow API_SPEC.md exactly.

The agent MUST NOT invent:

- response format
- pagination structure
- validation response
- error response

If API_SPEC.md does not define something, the agent must stop and report the missing specification instead of making assumptions.

## API Consistency Rules

All backend APIs MUST follow API_SPEC.md.

API_SPEC.md is the single source of truth for:

- success response
- error response
- validation response
- pagination response
- HTTP status codes

Controllers MUST:

- receive request
- validate DTO when applicable
- call Service
- return API_SPEC.md response

Controllers MUST NEVER:

- access Sequelize directly
- contain business logic
- duplicate Service logic

Services MUST:

- contain business logic
- access database
- never access Request
- never access Response
- never return Express responses

The agent MUST NOT:

- change response format of existing APIs
- modify completed endpoints unless required for compilation
- redesign API contracts
- introduce undocumented response wrappers

Every new endpoint must remain compatible with all previously completed endpoints.

These rules are permanent.

## DTO Evolution Rules

- DTOs must always reflect the current Employee model.
- Do not duplicate DTO fields across different DTOs unless required.
- When CreateEmployeeDto and UpdateEmployeeDto share the same validation rules, reuse validation through NestJS mapped-types (PartialType, PickType, OmitType) whenever appropriate instead of copying code.
- Do not modify completed DTOs unless the Employee model changes.

## Frontend Integration Rules

Frontend communicates ONLY with NestJS APIs.

Frontend MUST NEVER call:

- PostGraphile
- Database
- Sequelize

directly.

Apollo GraphQL code used during temporary development must be removed or replaced once the equivalent NestJS API exists.

Frontend MUST NOT duplicate business logic already implemented in the backend.

Search, filter, sorting and pagination logic belong to the backend whenever an API already supports them.

Frontend is responsible only for:

- displaying data
- collecting user input
- calling backend APIs
- rendering loading states
- rendering error states

API contracts MUST always follow API_SPEC.md.

No mock data may remain on pages that have already been integrated.

These rules are permanent.

## API Consumption Rules

API_SPEC.md is the single source of truth for all frontend API consumption.

Frontend MUST consume only fields defined by API_SPEC.md.

Frontend MUST NEVER:

- infer display values from IDs
- derive business data already provided by backend
- duplicate backend filtering
- duplicate backend sorting
- duplicate backend pagination
- duplicate backend validation
- duplicate backend business logic

If backend already returns display-ready fields
(for example department_name),
frontend MUST use those fields instead of reconstructing them.

Summary cards, dashboard widgets and statistics
MUST consume dedicated statistics APIs.

They MUST NEVER be calculated from paginated list data.

Frontend is responsible ONLY for:

- rendering UI
- collecting user input
- calling backend APIs
- displaying loading state
- displaying error state

Business rules belong to the backend.

Every frontend integration task must verify that API_SPEC.md and the implemented API remain consistent before marking the task complete.

## API Evolution Rules

When an existing frontend screen requires additional data:

1. Prefer extending an existing API if the new fields belong to the same resource.

2. Create a new endpoint only when the data has a different responsibility
   (for example statistics, dashboard summaries, reports, analytics).

3. Never introduce breaking changes to completed API contracts.

4. Preserve backward compatibility whenever possible.

5. Update API_SPEC.md before marking the task complete.

6. Frontend integration is considered complete only after:
   - API contract matches API_SPEC.md.
   - Frontend consumes the documented API.
   - Build succeeds.

## Lookup Data Rules

Lookup data represents master/reference data stored in the database.

Examples:

- Departments
- Roles
- Levels
- Employment Status
- Gender Options
- Future lookup tables

Frontend MUST NEVER hardcode lookup values that already exist in the database.

Frontend dropdowns MUST:

- display human-readable names
- submit IDs back to backend

Lookup APIs MUST:

- be reusable
- be independent from business APIs
- be documented in API_SPEC.md

Lookup APIs should return only the fields required for selection.

Avoid returning unnecessary business data.

Future frontend screens must reuse existing lookup APIs whenever possible.

## Runtime Verification Rules

A backend task is NOT considered complete
only because the project builds successfully.

Before marking any backend task complete,
verify:

- Module registration
- Dependency Injection
- Route registration
- Database connection
- Runtime endpoint accessibility

Compilation success is NOT runtime verification.

Every backend feature must be verified
at runtime whenever possible.

## Reusability Rules

Before creating a new API, hook, component, service or utility:

1. Search the project for an existing implementation.

2. Reuse existing code whenever possible.

3. If reusable code does not exist,
   create it in a generic form.

4. Avoid duplicate implementations.

5. Future tasks must extend reusable modules instead of creating new copies.

Every reusable module should have a single responsibility and a single source of truth.

## API Hook Rules

Frontend API calls must be centralized in reusable hooks.

Avoid calling fetch() directly inside pages or UI components unless the request is truly page-specific.

Prefer reusable hooks such as:

- useEmployees()
- useEmployee()
- useEmployeeStats()
- useDepartments()
- useEmployeeMutation()

Business pages should focus on rendering UI and user interaction.

API communication should remain inside reusable hooks whenever possible.

## Data Mapping Rules

Frontend and backend models may use different naming conventions.

All data transformation between API models and UI models must be centralized.

Avoid duplicating mapping logic across:

- pages
- components
- hooks

Prefer a dedicated mapper or transformation layer.

Business components should consume UI-ready models only.

## Import Source of Truth

Priority:

1. Excel Template

Defines Import columns and order.

2. API_SPEC.md

Defines Import API contracts.

3. TASKS.md

Defines implementation order.

4. AGENT.md

Defines implementation rules.

5. DECISIONS.md

Defines architecture.

Never invent template columns.

Never change template order.

Every Import task must follow this template.

Import History UI already exists.

Future Import tasks MUST integrate with the existing UI.

Do NOT redesign.

Do NOT replace components.

Backend must adapt to the existing frontend whenever possible.

## Import Responsibility Rules

Upload API

- upload file only
- save file only
- create ImportHistory only
- never read Excel
- never validate business rules

Producer

- publish RabbitMQ message only

Consumer

- read Excel
- parse Excel
- validate template structure
- insert ImportRaw
- update ImportHistory

Consumer MUST NEVER:

- validate business rules
- insert Employee

Cron Validation

- validate business rules
- validate duplicate employee
- validate Department
- validate Email
- insert Employee
- update ImportRaw status
- update ImportHistory status

Frontend

- communicates ONLY with NestJS APIs
- never communicates with RabbitMQ
- never communicates directly with PostgreSQL

## Import Template Rules

The official Import Template MUST remain backward compatible.

Never:

- rename columns
- reorder columns
- remove columns

Only append new OPTIONAL columns in future versions.

Every template modification MUST update:

- API_SPEC.md
- AGENT.md
- template version

The Employee name convention MUST always follow the database design:

Last Name

Nguyễn Văn

First Name

A

## Upload File Rules

Uploaded files are immutable.

Never overwrite uploaded files.

Never rename uploaded files after saving.

Always generate unique stored filenames.

Original filename is metadata only.

Stored filename is the only filename used by future Producer, Consumer and Cron.

Future components must never rely on the original uploaded filename.

Never modify uploaded files in place.

If a new file is required, create a new stored file.

## Import Upload Rules

The Upload API is responsible ONLY for:

- receiving the file
- validating upload constraints
- saving the physical file
- creating ImportHistory
- returning importId

The Upload API MUST NEVER:

- open Excel
- parse Excel
- validate Excel business data
- validate departments
- validate duplicate employees
- insert ImportRaw
- insert Employee
- publish RabbitMQ messages (before Task 19)
- calculate progress
- generate dashboard data

## Mutation Rules

Every Create / Update / Delete operation must:

- follow API_SPEC
- keep controller thin
- perform business logic inside services
- refresh affected frontend data
- never require manual page reload
- reuse existing hooks
- never duplicate API requests

## Import Source of Truth

The following priority MUST always be respected:

1. Excel Template
   Defines import columns and order.

2. API_SPEC.md
   Defines all Import API contracts.

3. TASKS.md
   Defines implementation order.

4. AGENT.md
   Defines implementation rules.

5. DECISIONS.md
   Defines architecture.

If any inconsistency exists, follow this priority.
Never invent new Excel columns.
Never change template columns without updating documentation.

Import History UI already exists.

Future Import tasks MUST integrate with the existing UI.

Do NOT redesign.

Do NOT replace components.

Do NOT change layout unless explicitly requested.

Backend must adapt to the existing frontend contract whenever possible.

## Import History Rules

ImportHistory is the single source of truth for every Import process.

Each uploaded file MUST create exactly one ImportHistory record.

ImportHistory must never be deleted automatically.

Future tasks (Producer, Consumer, Cron) must update the existing ImportHistory record instead of creating a new one.

Status changes are sequential only.

UPLOADED
→ QUEUED
→ PROCESSING
→ VALIDATING
→ SUCCESS | FAILED

Status must never move backwards.

Progress percentage belongs to ImportHistory.

No other table may store import progress.

## Upload File Rules
Uploaded files are immutable.

Never edit uploaded files.

Never overwrite uploaded files.

If another upload is needed,
create a completely new stored file.

The original uploaded file is always preserved
until future cleanup policies are introduced.

## Queue Preparation Rules

The Upload API must never know whether RabbitMQ exists.

The Upload API only returns importId.

Future Producer implementations are responsible
for publishing messages.

Future Consumer implementations are responsible
for processing messages.

The Upload API must never wait for background processing.

Upload APIs should always remain fast.

## Consumer Rules

Consumer is the only component allowed to open Excel files.

Consumer is the only component allowed to parse workbook contents.

Consumer is the only component allowed to create ImportRaw records.

Consumer must never insert Employee records.

Consumer must never perform business validation.

Consumer must never update frontend state directly.

## Cron Validation Rules

Cron Validation is the only component allowed to:

validate business rules,

validate duplicate Employee Code,

validate duplicate Email,

validate Department existence,

insert Employee records.

Cron must never read Excel files.

Cron must never parse uploaded files.

Cron only reads ImportRaw.

## API Stability Rules

Completed APIs are considered stable.

Future tasks must never redesign completed API contracts.

Only backward-compatible changes are allowed.

Breaking changes require updating:

API_SPEC.md

AGENT.md

DECISIONS.md

and explicit approval.

## Import Folder Rules

uploads/

imports/

must contain only original uploaded files.

ImportRaw stores parsed rows.

Employee stores validated business data.

These three layers must remain independent.

## Frontend Import Rules

The Import History UI already exists.

Future tasks must integrate backend APIs into the existing UI.

Do not redesign the Import History interface.

Backend implementations should adapt to the existing frontend whenever possible.

## Retry Rules

Retry must never create another ImportHistory.

Retry always reuses the existing ImportHistory.

Retry creates a new queue message only.

Retry never requires uploading the file again.

## Cleanup Rules

Uploaded files must not be deleted automatically.

Cleanup policies will be implemented in a future task.

Current tasks must always preserve uploaded files.

## RabbitMQ Infrastructure Rules

RabbitMQModule is the only place allowed to manage RabbitMQ connections.

Future Producers must reuse RabbitMQService.

Future Consumers must reuse RabbitMQModule.

RabbitMQ configuration must never be duplicated.

Environment variables are the single source of truth.

No business logic belongs inside RabbitMQModule.

## Messaging Rules

RabbitMQ infrastructure only provides messaging capability.

Business logic belongs to Producers and Consumers.

Infrastructure must never process Import data.

Infrastructure must never know Employee, ImportRaw, or ImportHistory business rules.

## RabbitMQ Connection Rules

Development environment intentionally uses:

```
connectionInitOptions.wait = false
```

to allow NestJS to start even if RabbitMQ is temporarily unavailable.

Production deployments should use:

```
connectionInitOptions.wait = true
```

to guarantee RabbitMQ is available before accepting requests.

This is an environment decision, not business logic.

Do not hardcode environment-specific behavior elsewhere.

## ImportRaw Rules

ImportRaw is a staging table and must preserve the original data exactly as it appears in the uploaded Excel file.

The Consumer MUST store 100% of the raw imported values without applying any business transformations.

The Consumer MUST NOT:

- convert business values (e.g. "Nam" → 1, "Nữ" → 2)
- convert Department names into Department IDs
- normalize Employee Codes
- modify names, dates, phone numbers, emails, or addresses
- apply business validation
- perform duplicate checking
- insert Employee records

Only basic parsing required to read the Excel file is allowed (such as reading cells and skipping completely empty rows).

All business transformations, normalization, validation, duplicate detection, and Employee creation are the exclusive responsibility of **Task 22 (Cron Validation)**.

ImportRaw must always remain the single source of truth for the original imported data.

## Import Consumer Rules

The Consumer is responsible only for transporting data from the uploaded Excel file into ImportRaw.

The Consumer MUST NOT modify business values.

The Consumer MUST preserve the row order from the original Excel file.

One Excel row MUST produce exactly one ImportRaw record.

The Consumer MUST stop processing immediately when the template structure is invalid.

The Consumer MUST never partially process an invalid template.

## Docker Rules

- Docker Compose is responsible only for infrastructure.
- Infrastructure consists of PostgreSQL, RabbitMQ, Hasura and PostGraphile.
- Backend and Frontend are intentionally executed outside Docker during development.
- Do not containerize Backend or Frontend unless explicitly requested.
- Docker Compose is the single source of truth for local infrastructure.

## Import Validation Message Rules

Import validation messages stored in ImportRaw.error_message must always be user-facing Vietnamese messages. Frontend displays them directly and must not translate them.

## Cron Row Processing Rules

Cron Validation (Task 22) processes each fetched ImportRaw row one by one — validate, then immediately persist that single row's Employee insert (if valid) and ImportRaw.validation_status, before moving to the next row. Rows are never collected and written together at the end of the batch. ImportHistory stats/progress are recomputed every 10 processed rows, plus once more after the batch finishes, to avoid an ImportHistory UPDATE per employee while still keeping the dashboard responsive.

## Import History Table Rules

The Import History page's employee table (Task 23) is a permanent, cross-upload history of every ImportRaw row ever staged — it is never scoped to a single upload/ImportHistory. It is backed by `GET /imports/history/records` (no import_history_id filtering, newest first by default), not `GET /imports/history/:id/records` (kept only for backward compatibility). The progress banner and the four stat cards remain scoped to the latest ImportHistory only (`GET /imports/history/latest`) and must never be computed from the table's data.