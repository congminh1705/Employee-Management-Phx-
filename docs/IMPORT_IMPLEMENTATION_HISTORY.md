# Implementation History — Task 4 through Task 23

This document records what was actually built, task by task, from the
`ImportRaw` migration (Task 4) through the Import Dashboard (Task 23). It
covers the Employee CRUD foundation (Tasks 7–15.5) as well as the Import
pipeline itself, since Cron Validation (Task 22) depends directly on the
`Employee`/`Department` models those tasks introduced.

This is **not** a changelog and **not** a copy of past task reports — each
section summarizes the *final* result of that task as it exists in the
codebase today, not the step-by-step narrative of how it was built. For the
current architecture (not its history), see `docs/IMPORT_SYSTEM_GUIDE.md`.
Every file path below was checked against the current repository before
writing this document; where a file no longer exists or was superseded, that
is called out explicitly.

---

# Task 4 – ImportRaw Migration

### Purpose
Introduce the database table that would eventually hold one row per employee
parsed from an uploaded Excel file, ahead of any Import business logic.

### Files Added
- `migrations/20260702040000-create-import-raw.js`

### Why these files changed
- **`create-import-raw.js`** — creates `import_raw` with the raw Excel
  columns (`employee_code`, `last_name`, `first_name`, `gender`,
  `date_of_birth`, `start_date`, `phone`, `email`, `address`, `department`,
  all `STRING` — deliberately untyped/unconverted) plus a technical
  `status`/`error_message` pair. No `import_history_id` or
  `validation_status` yet — those were added later, in Task 22.

### Architecture impact
Established the staging table that everything from Task 20 onward (Consumer,
then Cron) reads and writes.

### Important implementation decisions
- Every business column is stored as `STRING`, never typed (`DATE`,
  `SMALLINT`, etc.), because `ImportRaw` must preserve the Excel value
  byte-for-byte — typing it would force an implicit conversion at insert
  time, which is a business transformation.

### Known refinements
- A separate, earlier migration, `migrations/20260702030836-create-import-history-details.js`,
  creates a table `import_history_details` with a similar
  intent (per-row error info linked to `import_histories`). **This table has
  no corresponding Sequelize model and is not referenced anywhere in
  `src/`.** It predates `import_raw` by about nine hours in the migration
  timestamps and was superseded by the `ImportRaw` design before any code was
  written against it. It still runs if migrations are replayed from scratch,
  but it is dead schema — flagged here so a future developer doesn't assume
  it's part of the live design.

---

# Task 5 – ImportRaw Sequelize Model

### Purpose
Give the ORM a typed interface to the `import_raw` table created in Task 4.

### Files Added
- `src/modules/import-raw/import-raw.model.ts`

### Why these files changed
- **`import-raw.model.ts`** — one `sequelize-typescript` model, `underscored:
  true`, UUID primary key defaulting to `gen_random_uuid()`. At this point it
  only mirrored the Task 4 migration; `import_history_id` and
  `validation_status` were added to this same file later (Task 22).

### Architecture impact
No dedicated `ImportRawModule` was ever created — the model is registered
directly by `ImportModule` via `SequelizeModule.forFeature`. This remains
true today.

### Important implementation decisions
- Keeping `ImportRaw` as a bare model (no module, no service of its own)
  was a deliberate minimalism choice: at this point nothing needed to expose
  `ImportRaw`-specific business logic — all reads/writes belong to whichever
  component (Consumer, Cron, or the history query service) owns that
  operation.

---

# Task 6 – Model Associations

### Purpose
Wire the `Employee` ↔ `Department` relationship so later features
(department name display, department-based filtering, Cron's department
lookup) have a real association to query through.

### Files Modified
- `src/modules/employee/employee.model.ts`
- `src/modules/department/department.model.ts`

### Why these files changed
- **`employee.model.ts`** — added `@ForeignKey(() => Department)
  department_id` and `@BelongsTo(() => Department) department`.
- **`department.model.ts`** — added `@HasMany(() => Employee) employees`.

### Architecture impact
Every later feature that needs a department name alongside an employee
(Employee List's `department_name`, Cron's department-name-to-id resolution)
relies on this association rather than a manual join.

### Important implementation decisions
- `ImportRaw` was deliberately **not** given a Sequelize association to
  `ImportHistory` even after `import_history_id` was added in Task 22 — it's
  a plain nullable UUID column, queried directly. `ImportRaw` also has no
  association to `Employee`: a valid row causes a new, independent `Employee`
  insert, with no FK back to the staging row that produced it.

---

# Task 7 – Employee Module

### Purpose
Establish the NestJS module boundary for all Employee functionality.

### Files Added
- `src/modules/employee/employee.module.ts`

### Why these files changed
- **`employee.module.ts`** — registers `Employee` via
  `SequelizeModule.forFeature([Employee])`, declares `EmployeeController`/
  `EmployeeService`, and exports both `EmployeeService` and the Sequelize
  feature module so other modules (Import's Cron) can inject the `Employee`
  model without re-declaring it.

### Architecture impact
This export is what lets `ImportModule` inject `Employee` directly for
Cron's inserts, instead of duplicating a second registration.

### Important implementation decisions
None specific to this task — a standard NestJS feature module.

---

# Task 8 – Employee Service

### Purpose
Own all Employee business/query logic, kept out of the Controller.

### Files Added
- `src/modules/employee/employee.service.ts`

### Why these files changed
- **`employee.service.ts`** — `findAll` (keyword/department/sort/pagination
  via Sequelize `where`/`order`/`include`), `getStats`, `findById`, `create`,
  `update`, `remove`. `findAll` includes `Department` and flattens the result
  to `department_name` so the frontend never has to resolve an id itself.

### Architecture impact
This is the same service Cron Validation (Task 22) never touches directly —
Cron inserts `Employee` rows through its own injected `Employee` model, not
through `EmployeeService`, since Cron's insert path (bulk business validation
+ duplicate checks) doesn't match the single-record CRUD shape this service
was built for.

### Important implementation decisions
- `department_name` is computed once, here, at read time — every later
  frontend task (14, 14.2) was written to consume this field directly rather
  than re-deriving it from `department_id`.

---

# Task 9 – Employee Controller

### Purpose
Expose the Employee Service over HTTP.

### Files Added
- `src/modules/employee/employee.controller.ts`

### Why these files changed
- **`employee.controller.ts`** — thin controller: DTO validation via
  `ValidationPipe`, delegates everything to `EmployeeService`, wraps results
  in the standard `{ success, data, message }` / `{ success, data,
  pagination }` envelopes. `GET /employees/stats`, `GET /employees/:id`,
  `POST /employees`, `PUT /employees/:id`, and `DELETE /employees/:id` (added
  later, Task 15.5) all live here.

### Architecture impact
Set the pattern (thin controller, `ValidationPipe` + custom
`exceptionFactory` for the standard error envelope) that every later
controller in this project, including `ImportController`, follows.

### Important implementation decisions
- UUID route params use a shared `ParseUUIDPipe` with a custom
  `exceptionFactory` so an invalid id produces the same validation-error
  shape as a DTO failure, rather than Nest's default 400 body.

---

# Task 10 – Employee List API

### Purpose
Deliver the complete backend query surface the Employee List page needs in
one pass — search, department filter, sort, pagination.

### Files Added
- `src/modules/employee/dto/employee-query.dto.ts`

### Files Modified
- `employee.controller.ts` (`GET /employees`)
- `employee.service.ts` (`findAll`)

### Why these files changed
- **`employee-query.dto.ts`** — `keyword`, `department`, `page`, `pageSize`,
  `sortBy`, `sortDirection`, all optional with `class-validator`/
  `class-transformer` coercion (page/pageSize to `int`, defaults `1`/`10`).

### Architecture impact
This task's scope was explicitly widened (see `.agents/DECISIONS.md`,
2026-07-10) to be the *complete* backend for the Employee List page in one
task, rather than splitting search/filter/sort/pagination into separate
tasks.

### Important implementation decisions
- `sortBy` accepts any column name as a raw string (no allow-list) — the
  frontend (Task 14) only ever sends `employee_code`, so this hasn't been a
  problem in practice, but it means the DTO itself doesn't constrain which
  columns are sortable.

---

# Task 11 – Employee Detail API

### Purpose
Serve one employee's full detail for the Edit page.

### Files Modified
- `employee.controller.ts` (`GET /employees/:id`)
- `employee.service.ts` (`findById`)

### Why these files changed
- Straightforward `findByPk`, 404 via the shared error envelope when not
  found.

### Architecture impact
None beyond completing the CRUD surface — this is the read half that Task
15 (frontend Edit) later consumes via `useEmployee.ts`.

### Important implementation decisions
None beyond what Task 9 already established.

---

# Task 12 – Create Employee API

### Purpose
Allow new employees to be created through a validated API instead of direct
DB access.

### Files Added
- `src/modules/employee/dto/create-employee.dto.ts`

### Files Modified
- `employee.controller.ts` (`POST /employees`)
- `employee.service.ts` (`create`)

### Why these files changed
- **`create-employee.dto.ts`** — `employee_code`/`first_name`/`last_name`
  required (`class-validator`); every other field (`gender`, dates, `phone`,
  `email`, `address`, `status`, `department_id`) optional with type-specific
  validators (`IsDateString`, `IsEmail`, `IsUUID`, etc.).

### Architecture impact
This DTO's shape is exactly what Cron Validation (Task 22) mirrors when it
constructs `ValidatedEmployeeRow` for `bulkCreate`/`create` — the same
required/optional split (`employee_code`/`last_name`/`first_name` required,
everything else optional) is the business rule Cron enforces on imported
rows.

### Important implementation decisions
- DTOs are mandatory for every POST/PUT (per `.agents/AGENT.md`
  "Implementation Rules") — Controllers never accept untyped bodies.

---

# Task 13 – Update Employee API

### Purpose
Allow editing an existing employee through a validated API.

### Files Added
- `src/modules/employee/dto/update-employee.dto.ts`

### Files Modified
- `employee.controller.ts` (`PUT /employees/:id`)
- `employee.service.ts` (`update`)

### Why these files changed
- **`update-employee.dto.ts`** — currently `export class UpdateEmployeeDto
  extends CreateEmployeeDto {}`: it reuses `CreateEmployeeDto`'s validators
  directly rather than via `PartialType`/`PickType`/`OmitType`, so Update
  currently requires the same required fields as Create.

### Architecture impact
None beyond completing CRUD.

### Important implementation decisions
- `.agents/AGENT.md`'s "DTO Evolution Rules" call for reusing NestJS
  mapped-types (`PartialType`, etc.) "whenever appropriate" — worth
  re-checking if Update's requirements ever need to diverge from Create's,
  since today's plain `extends` does not relax any field.

---

# Task 14 – Frontend Integration - Employee List

### Purpose
Connect the existing Employee List page to the real `GET /employees` API and
remove the temporary GraphQL/mock path.

### Files Added
- `src/hooks/useEmployees.ts`

### Files Modified
- `src/app/employees/page.tsx`

### Files Removed
- `src/data/employees.ts` (mock data — confirmed deleted, no longer present)
- `src/graphql/employee/queries.ts`, `src/graphql/employee/mutations.ts`
  (temporary PostGraphile GraphQL calls — confirmed deleted, no longer
  present)

### Why these files changed
- **`useEmployees.ts`** — owns keyword/department/sort/pagination state,
  fetches `GET /employees`, maps the API row shape to the frontend's
  `Employee` display type (including gender code → label via
  `genderCodeToLabel`).
- **`employees/page.tsx`** — now sources its list purely from
  `useEmployees()`.

### Architecture impact
Established the "hooks own API calls, pages/components stay presentational"
pattern that every later frontend task (14.2, 14.3, 15, 23) follows.

### Important implementation decisions
- Gender is stored as a numeric code (`1`/`0`) backend-side but always
  displayed as a Vietnamese label (`Nam`/`Nữ`) frontend-side — the mapping
  lives in one place (`utils/employee.ts`, consolidated in Task 15.5) rather
  than being duplicated per page.

### Known refinements
- **Note:** `ApolloProvider`/`lib/apollo.ts` (the temporary GraphQL client
  infrastructure) still exist in the codebase and are still wired into
  `app/layout.tsx` today, even though `.agents/AGENT.md`'s "Frontend
  Integration Rules" state Apollo code should be removed once the
  equivalent NestJS API exists. This is a known inconsistency worth cleaning
  up in a future task, not something this document's scope corrects.

---

# Task 14.1 – Employee List API Completion & Frontend Compatibility

### Purpose
Give the List page everything it still needed: department name in the list
response, `sortBy`/`sortDirection`, and a dedicated stats endpoint.

### Files Added
- (none — extended existing files)

### Files Modified
- `employee.service.ts` (`department_name` via `include`, `sortBy`/
  `sortDirection` in `findAll`, new `getStats`)
- `employee.controller.ts` (`GET /employees/stats`)
- `API_SPEC.md`

### Why these files changed
- **`employee.service.ts`** — `findAll` now `include`s `Department` and
  flattens `department.name` onto each row as `department_name`; `getStats`
  computes `total`/`active`/`inactive` via `count()`.

### Architecture impact
This is the point at which `department_name` became a first-class API field
— every later consumer (Task 14.2's table, Task 15's Form department
display) reads it directly instead of resolving `department_id` client-side.

### Important implementation decisions
- Backend-only task by design — no frontend changed here, so Task 14.2 could
  be reviewed as a pure frontend change against an already-stable contract.

---

# Task 14.2 – Employee List Frontend Completion

### Purpose
Make the List page fully consume the now-complete backend contract.

### Files Modified
- `src/components/employee/list/Table.tsx`
- `src/components/employee/list/Filter.tsx`
- `src/components/employee/list/Stats.tsx`
- `src/hooks/useEmployeeStats.ts` *(added)*

### Why these files changed
- **`Table.tsx`** — displays `department_name` (never a raw id), sends
  `sortBy`/`sortDirection` on sort changes.
- **`Stats.tsx`** — now calls `useEmployeeStats()` internally (no props) and
  renders `total`/`active`/`inactive` from `GET /employees/stats` — never
  derived by counting the current page of `Table.tsx` rows.
- **`useEmployeeStats.ts`** — thin fetch hook for the stats endpoint.

### Architecture impact
Established the rule (later restated generally in `.agents/AGENT.md`
"Lookup Data Rules"/"API Consumption Rules") that summary/statistics widgets
must always consume a dedicated statistics API, never be computed from
paginated list data — a rule Task 23's Import stat cards also follow.

### Important implementation decisions
None beyond what's stated above — frontend-only, no backend change.

---

# Task 14.3 – Department Lookup API

### Purpose
Let the department filter (List page) and department picker (Add/Edit form,
Task 15) load real departments instead of a hardcoded list.

### Files Added
- `src/modules/department/department.controller.ts`
- `src/modules/department/department.service.ts`
- `src/modules/department/department.module.ts`
- `src/hooks/useDepartments.ts`

### Why these files changed
- **`department.controller.ts`/`department.service.ts`** — `GET
  /departments` returns `{ id, name }` only, ordered by `name ASC` — a
  minimal lookup endpoint, no business data.
- **`useDepartments.ts`** — fetch-on-mount hook returning
  `{ departments, loading, error }`, reused unmodified by both the List
  filter and the Add/Edit `Form.tsx`.

### Architecture impact
Set the "Lookup Data Rules" pattern later codified in `.agents/AGENT.md`:
lookup APIs are minimal, reusable, and independent of any specific business
API — this is the same shape Cron (Task 22) relies on conceptually
(department *name* is the join key, never an id typed by the user).

### Important implementation decisions
- The endpoint intentionally returns only `id`/`name` — no `description` or
  other `Department` fields — since a dropdown never needs more.

---

# Task 14.4 – Backend Bootstrap & Runtime Verification

### Purpose
Confirm the whole backend actually boots with every model/module registered
together, before building more features on top.

### Files Modified
- `src/app.module.ts`

### Why these files changed
- **`app.module.ts`** — registers `ConfigModule`, `SequelizeModule.forRoot`
  (with all models: `Employee`, `Department`, `ImportRaw`, `ImportHistory`),
  and `EmployeeModule`/`DepartmentModule` together, confirming DI resolves
  across module boundaries.

### Architecture impact
No new APIs or schema — this was a verification checkpoint, not a feature.
`app.module.ts` in its current form (also registering `ScheduleModule` and
`ImportModule`/`RabbitMQModule`, added in later tasks) descends directly from
this file.

### Important implementation decisions
- Documented at the time that live DB-backed verification wasn't possible in
  that environment (no local Postgres) — route registration and DI wiring
  were verified instead of actual query results.

---

# Task 15 – Frontend Integration - Employee Add/Edit

### Purpose
Connect the existing Add/Edit UI to the real Create/Update/Detail APIs.

### Files Added
- `src/hooks/useEmployee.ts`
- `src/hooks/useEmployeeMutation.ts`

### Files Modified
- `src/components/employee/Form.tsx`
- `src/app/employees/add/page.tsx`
- `src/app/employees/[id]/edit/page.tsx`

### Why these files changed
- **`useEmployee.ts`** — fetches `GET /employees/:id` for Edit mode.
- **`useEmployeeMutation.ts`** — generic `create`/`update`/`remove` (remove
  added later, Task 15.5), all posting to the standard API envelope and
  surfacing both a general `error` and field-level `fieldErrors`.
- **`Form.tsx`** — single shared component driven by a `formType: "add" |
  "edit"` prop; both `add/page.tsx` and `[id]/edit/page.tsx` are now thin
  wrappers around it.

### Architecture impact
One form component serving two routes (via a `formType` prop) became the
project's standard pattern for "same UI, two backend operations" — no
parallel Add-only/Edit-only component was ever created.

### Important implementation decisions
- Department is shown as a name in the dropdown but submitted as an id
  (`useDepartments()` + a name↔id mapping in `Form.tsx`) — consistent with
  the "Lookup Data Rules" established in Task 14.3.

---

# Task 15.5 – Employee CRUD Completion & UI Fixes

### Purpose
Close the remaining CRUD gap (Delete) and fix small but load-bearing UI
inconsistencies (gender mapping, row numbering).

### Files Added
- `src/utils/employee.ts`

### Files Modified
- `employee.controller.ts` (`DELETE /employees/:id`)
- `employee.service.ts` (`remove`)
- `useEmployeeMutation.ts` (`remove`)
- `Form.tsx`, list components (row-number computation)

### Why these files changed
- **`employee.controller.ts`/`employee.service.ts`** — thin `DELETE`
  endpoint + UUID validation + 404, matching every other endpoint's shape.
- **`utils/employee.ts`** — single source of truth for gender code↔label
  (`GENDER_MALE = 1` / `Nam`, `GENDER_FEMALE = 0` / `Nữ`), replacing
  per-component gender logic.

### Architecture impact
This is the point the Employee CRUD surface became fully complete — every
later task (Import's Cron insert, in particular) reuses this exact gender
convention (`1` = Nam, `0` = Nữ) rather than inventing its own.

### Important implementation decisions
- Row numbers in list/table UIs are computed purely from pagination
  (`(page - 1) * pageSize + index + 1`), never from a row's id — ids are
  UUIDs with no relationship to display order.

---

# Task 16 – Excel Template

### Purpose
Give the Import feature a single, versioned Excel template — the contract
every future upload must match.

### Files Added
- `src/modules/import/import-template.service.ts`

### Files Modified
- `import.controller.ts` (`GET /imports/template`)
- `import.module.ts`
- `ImportModal.tsx` ("Tải xuống file mẫu" button)

### Why these files changed
- **`import-template.service.ts`** — owns `EMPLOYEE_COLUMNS` (the ten-column
  order: Employee Code, Last Name, First Name, Gender, Date of Birth, Start
  Date, Phone, Email, Address, Department) and generates the `.xlsx`
  workbook in memory (bold/centered/frozen header row) via `exceljs`.
- **`ImportModal.tsx`** — a plain link-style download using the endpoint's
  binary response; no template logic lives in the frontend.

### Architecture impact
`EMPLOYEE_COLUMNS` became the permanent, single source of truth for column
order — the Consumer (Task 20) validates every uploaded file's header
against this exact array, and it must never be reordered, only appended to
in a future template version.

### Important implementation decisions
- The template is generated in-memory per request rather than served as a
  static file, so the column list only ever needs to be correct in one
  TypeScript array.

---

# Task 17 – Import Upload API (Temporary Synchronous)

### Purpose
Accept an uploaded file and create the permanent `ImportHistory` record for
it — nothing more.

### Files Added
- `src/modules/import/import-upload.service.ts`
- `src/modules/import/import-history.model.ts`
- `migrations/20260701174518-create-import-histories.js`

### Files Modified
- `import.controller.ts` (`POST /imports/upload`)
- `import.module.ts`

### Why these files changed
- **`import-upload.service.ts`** — at this point: save the file (via
  Multer's `diskStorage`), create one `ImportHistory` row with
  `status = UPLOADED`, return it. No Excel reading, no RabbitMQ (that's Task
  19).
- **`import-history.model.ts`** — `import_histories` table model:
  `file_name`, counts, `status`.

### Architecture impact
Every later Import task builds on top of this: the single, permanent
`ImportHistory` row created here is the one row Producer/Consumer/Cron all
update through the rest of the pipeline — it is never re-created per retry
or per processing stage.

### Important implementation decisions
- Deliberately synchronous and file-size-blocking by design at this stage —
  this endpoint was explicitly documented as *temporary*, expected to become
  the Producer once RabbitMQ existed (Task 19).

---

# Task 17.5 – Import Architecture

### Purpose
Document-only task: lock in the permanent Upload → Producer → RabbitMQ →
Consumer → ImportRaw → Cron → Employee pipeline and its per-component
responsibility boundaries, before any of Producer/Consumer/Cron existed.

### Files Modified
- `.agents/DECISIONS.md`

### Why these files changed
- **`DECISIONS.md`** — recorded the permanent pipeline and the rule that
  responsibilities between Upload/Producer/Consumer/Cron must never overlap.

### Architecture impact
No runtime behavior changed. This decision is why every later task (18–22)
could be reviewed against a fixed contract instead of an evolving one.

### Important implementation decisions
See `docs/IMPORT_SYSTEM_GUIDE.md` Section 10 for the consolidated, still-live
version of these rules.

---

# Task 18 – RabbitMQ Infrastructure

### Purpose
Stand up the RabbitMQ connection, exchange, queue, and routing key — with no
Producer/Consumer logic yet.

### Files Added
- `src/modules/rabbitmq/rabbitmq.module.ts`
- `src/modules/rabbitmq/rabbitmq.service.ts`
- `src/modules/rabbitmq/rabbitmq.constants.ts`

### Files Modified
- `app.module.ts` (registers `RabbitMQModule`)
- `.env` (`RABBITMQ_URI`, `RABBITMQ_EXCHANGE`, `RABBITMQ_IMPORT_QUEUE`,
  `RABBITMQ_IMPORT_ROUTING_KEY`)

### Why these files changed
- **`rabbitmq.module.ts`** — `@golevelup/nestjs-rabbitmq` `forRootAsync`,
  reading connection URI, one `direct` exchange, and one queue (`
  createQueueIfNotExists: true`) entirely from `.env` via `ConfigService`.
  `connectionInitOptions: { wait: false }` so Nest boots even with no broker
  reachable.
- **`rabbitmq.service.ts`** — exposes only `isConnected()`, exchange/queue/
  routing-key getters, and (added in Task 19) `publish()`. No Import-specific
  logic.

### Architecture impact
`RabbitMQModule` became the single place allowed to manage the connection —
every later component (Producer, Consumer) only ever calls
`RabbitMQService`, never the underlying `AmqpConnection` directly except
through it.

### Important implementation decisions
- `wait: false` is a deliberate development-time choice so unrelated routes
  (Employee, Department) keep working even if RabbitMQ is down; production
  should flip this to `true` (see `docs/IMPORT_SYSTEM_GUIDE.md` Section 6).

### Known refinements
- **Docker Compose integration was not part of the original Task 18
  implementation.** At the time, no RabbitMQ broker existed in
  `docker/docker-compose.yml` and the connection could only be verified as
  "attempts and retries with `ECONNREFUSED`." The actual `rabbitmq` service
  (image `rabbitmq:3-management`, ports `5672`/`15672`, `rabbitmq_data`
  volume, `rabbitmq-diagnostics` healthcheck) was added to
  `docker/docker-compose.yml` later, as a separate infrastructure-only
  request, not as a renumbered task. It is documented in
  `docs/IMPORT_SYSTEM_GUIDE.md` Section 11.

---

# Task 19 – Import Producer

### Purpose
Turn the temporary synchronous Upload API into the real Producer: publish a
queue message instead of doing nothing further.

### Files Added
- `src/modules/import/import-producer.service.ts`

### Files Modified
- `import-upload.service.ts` (now calls the Producer after creating
  `ImportHistory`)
- `import.module.ts`

### Why these files changed
- **`import-producer.service.ts`** — `publishImportJob(history)` builds a
  versioned payload (`{ version: 1, importId, storedFileName,
  originalFileName, uploadedAt }`), publishes it via
  `RabbitMQService.publish(routingKey, payload)`, and flips `ImportHistory`
  to `QUEUED` on success or `FAILED` on a publish error.
- **`import-upload.service.ts`** — `processUpload` now ends by calling
  `importProducerService.publishImportJob(history)` instead of returning
  immediately after creating the row.

### Architecture impact
This is the point the Upload API stopped being "the whole pipeline" and
became strictly the first stage — everything after `QUEUED` now happens
asynchronously, off the request/response cycle.

### Important implementation decisions
- The payload carries a `version` field from day one specifically so a
  future breaking payload shape change has an explicit migration path
  instead of an ambiguous one.
- A Producer publish failure is treated as a hard failure (`ImportHistory` →
  `FAILED`, HTTP 500 to the caller) rather than silently leaving the row at
  `UPLOADED` — the user needs to know the upload did not actually get
  queued.

---

# Task 20 – Import Consumer

### Purpose
Consume the queued message, read and parse the Excel file, and stage its
rows into `ImportRaw`.

### Files Added
- `src/modules/import/import-consumer.service.ts`

### Files Modified
- `import.module.ts`

### Why these files changed
- **`import-consumer.service.ts`** — `onModuleInit()` registers a subscriber
  imperatively (see Known Refinements), moves `ImportHistory` to
  `PROCESSING`, opens the file from `IMPORT_UPLOAD_DIR`, validates the
  worksheet name and header row against `EMPLOYEE_COLUMNS`, parses each
  non-empty row, and `bulkCreate`s the resulting `ImportRaw` rows.

### Architecture impact
Consumer is the only component in the entire system allowed to open an
Excel file — this is enforced by convention (documented rule), not by a
runtime guard.

### Important implementation decisions
- Consumer validates *structure* only (worksheet name + exact header match)
  — never business data. A structurally invalid file fails the whole import
  immediately (`markFailed`); a per-row parse problem does not (see Task 21).

### Known refinements
- **Imperative subscription instead of `@RabbitSubscribe`:** the decorator's
  options are evaluated at class-definition/import time, before
  `ConfigModule` loads `.env` — this produced a broken
  `undefined::undefined::amqpgen` subscription in practice. Registering via
  `RabbitMQService.getConnection().createSubscriber(...)` inside
  `onModuleInit()` fixed it.
- **`createSubscriber()` is not awaited:** awaiting it synchronously was
  found to block Nest's entire bootstrap indefinitely when no broker was
  reachable, which defeated `connectionInitOptions: { wait: false }`. It is
  called fire-and-forget; `amqp-connection-manager` re-runs the queued setup
  once a channel connects.
- **`.value`, not `.text`:** cell reading (`cellToString`/`valueToString`)
  uses each cell's underlying `.value`, not the display-formatted `.text` —
  necessary to preserve the original imported value exactly (a formatted
  date or number's `.text` is a rendering, not the underlying data).

---

# Task 21 – ImportRaw Processing

### Purpose
Make per-row staging resilient: one bad row must not fail an entire import,
and `ImportHistory`'s staging counts must reflect real per-row outcomes.

### Files Added
- `src/modules/import-raw/import-raw-status.ts`

### Files Modified
- `import-consumer.service.ts` (`parseRows` now wraps each row in its own
  try/catch)

### Why these files changed
- **`import-raw-status.ts`** — `IMPORT_RAW_STATUS`: `RAW` (0, unused
  default), `PARSE_ERROR` (1), `READY` (2). Permanently reserved for
  technical/staging meaning only.
- **`import-consumer.service.ts`** — a row that throws while being read is
  still inserted, with `status = PARSE_ERROR` and a technical
  `error_message`, instead of aborting the whole batch. `ImportHistory.
  total_records`/`success_records`/`failed_records` are derived from
  `READY` vs `PARSE_ERROR` counts.

### Architecture impact
Introduced the technical/business status split that Task 22 later builds
its own, separate `validation_status` enum on top of — `IMPORT_RAW_STATUS`
was explicitly decided to never gain business values (`VALID`/`INVALID`/
etc.).

### Important implementation decisions
- A single malformed row degrading to `PARSE_ERROR` (rather than aborting
  the batch) keeps the staging table useful even when a few rows have
  technical issues — only a structural, file-level problem still fails the
  whole import.

---

# Task 22 – Cron Validation

### Purpose
Business-validate every staged `ImportRaw` row and insert the resulting
`Employee` records — the only component in the system allowed to do so.

### Files Added
- `src/modules/import/import-cron.service.ts`
- `src/modules/import-raw/import-raw-validation-status.ts`
- `src/modules/import/import-validation-messages.ts`
- `migrations/20260719100000-add-cron-fields-to-import-raw.js`
- `migrations/20260719100500-add-progress-to-import-histories.js`

### Files Modified
- `import-raw.model.ts` (`import_history_id`, `validation_status`)
- `import-history.model.ts` (`progress`)
- `import-consumer.service.ts` (stamps `import_history_id` on inserted rows;
  stopped setting `ImportHistory.status` after staging — see refinements)
- `import.module.ts`
- `app.module.ts` (`ScheduleModule.forRoot()`)

### Why these files changed
- **`import-cron.service.ts`** — `@Cron(EVERY_5_MINUTES)`, guarded by an
  in-memory `isRunning` flag; selects up to 50 `validation_status = PENDING`
  rows; validates required fields, gender, phone/email format, department
  existence, date rules, and code/email/phone duplicates (against both
  existing `Employee` rows and the rest of the current batch); inserts
  `Employee` for valid rows.
- **`import-validation-messages.ts`** — centralizes every Vietnamese
  validation message Cron writes to `error_message`, so no message string is
  hardcoded more than once.
- **`import-raw-validation-status.ts`** — `PENDING`/`VALID`/`INVALID`, a
  business-status enum kept strictly separate from `IMPORT_RAW_STATUS`.

### Architecture impact
This is the task that introduced business validation and `Employee`
insertion into the pipeline for the first time — every prior task only
staged data.

### Important implementation decisions
- `department_id`/`employee_code`/`email`/`phone` duplicate/lookup checks
  happen against a pre-fetched snapshot (existing `Employee` rows + a running
  "seen in this batch" set) rather than one query per row, since 50 rows'
  worth of per-row queries would be far more expensive.
- Validation error messages are Vietnamese and centralized precisely because
  the frontend displays `ImportRaw.error_message` as-is and must never
  translate it.

### Known refinements
- **Schema additions (2026-07-19):** `import_raw.import_history_id`
  (nullable FK, `onDelete SET NULL`) and `import_raw.validation_status`
  (SMALLINT, default 0) were added because, without them, Cron had no way to
  attribute validated/invalid counts back to the correct `ImportHistory`.
  `import_histories.progress` was added for the same reason — no column
  existed for a value `.agents/AGENT.md` already required to exist.
- **Query/lifecycle refinement (same day):** Cron's query was narrowed to
  filter only on `validation_status = PENDING` (no longer additionally on
  `status = READY`), and `ImportHistory.status` ownership moved entirely to
  Cron. Previously Consumer set `SUCCESS` right after staging, which made
  `VALIDATING` permanently unreachable; Consumer now leaves the row at
  `PROCESSING`, and only Cron drives it through `VALIDATING → SUCCESS`.
- **Vietnamese validation messages (later refinement):** all validation
  messages were translated from English to Vietnamese and centralized into
  `import-validation-messages.ts`, since the frontend displays
  `error_message` directly with no translation layer.
- **Row-by-row processing (later refinement):** Cron no longer collects
  valid/invalid rows into arrays and writes them all in one transaction at
  the end of a batch. Each row is now validated and persisted immediately —
  a `VALID` row's `Employee` insert and its `ImportRaw` update happen
  together in one per-row transaction; an `INVALID` row gets one immediate
  update. `ImportHistory` stats are recomputed every 10 processed rows, plus
  once more after the batch finishes. This exists so the frontend's 7-second
  poll observes employees transitioning state gradually instead of up to 50
  rows flipping simultaneously.

---

# Task 23 – Import Dashboard

### Purpose
Wire the already-existing Import History frontend page to real backend
data — progress banner, stat cards, and the employee table.

### Files Added
- `src/modules/import/import-history-query.service.ts`
- `src/hooks/useImportHistory.ts`

### Files Modified
- `import.controller.ts` (`GET /imports/history/latest`, `GET
  /imports/history/:id/records`, then `GET /imports/history/records` —
  refinement)
- `import.module.ts`
- `src/components/employee/ImportHistory.tsx` (relabeled columns/fields;
  layout unchanged)
- `src/types/importHistory.ts`
- `API_SPEC.md`

### Files Removed
- `src/data/importHistory.ts` (mock accounting-voucher data — confirmed
  deleted, no longer present)

### Why these files changed
- **`import-history-query.service.ts`** — `getLatestSummary()` (single
  newest `ImportHistory`, mapped to the banner/stat-card shape) and
  `getRecords()`/`getAllRecords()` (paginated `ImportRaw` rows, shared query
  logic factored into a private `queryRecords` helper).
- **`ImportHistory.tsx`** — the page's pre-existing table (originally an
  unrelated accounting-voucher mock) was relabeled in place to Employee
  Code/Last Name/First Name/Department/Email/Phone/Address, with the exact
  same markup, styling, and pagination — not redesigned.
- **`useImportHistory.ts`** — keeps two independent fetches: summary (banner
  + stats, always the latest import) and records (the table), each with its
  own 7-second poll while the latest import is still active.

### Architecture impact
This task connected the entire pipeline (Tasks 16–22) to a real UI for the
first time — before this, every prior Import task's result was only
verifiable through logs/DI/build checks.

### Important implementation decisions
- One table row = one `ImportRaw` record (one employee), not one row per
  `ImportHistory` (one row per file) — an explicit user decision after the
  pre-existing UI's columns were found to have no correspondence to a
  per-file list.
- The progress banner and stat cards are derived entirely from
  `ImportHistory` fields (`progress`/`total_records`/`success_records`/
  `failed_records`), never computed from the current page of table rows.

### Known refinements
- **Cross-upload table (later refinement):** the table originally loaded
  `GET /imports/history/:id/records` scoped to the *latest* import, so each
  new upload's table view replaced the previous one. A new endpoint, `GET
  /imports/history/records`, was added with no `import_history_id` filter —
  the table now shows every `ImportRaw` row ever staged, across every
  upload, and a new upload appends instead of replacing. `GET
  /imports/history/:id/records` was kept, unmodified, for backward
  compatibility.
- **Stable default ordering (later refinement):** the new endpoint's default
  order changed from `created_at DESC` alone to `created_at DESC, id DESC`.
  Rows inserted in the same batch can share an identical `created_at`
  timestamp, which alone is not a stable sort — Postgres could return ties
  in a different order on every request, making the table appear to
  reshuffle on refresh. `id` (unique per row) breaks every tie
  deterministically; it was not used as the *primary* key because it's a
  random UUID with no relationship to insertion order.

---

## Final Summary

| Task | Feature | Major Files | Current Owner |
|---|---|---|---|
| 4 | ImportRaw table | `migrations/20260702040000-create-import-raw.js` | — (schema only) |
| 5 | ImportRaw model | `import-raw.model.ts` | `ImportModule` (registered directly, no dedicated module) |
| 6 | Employee↔Department associations | `employee.model.ts`, `department.model.ts` | `EmployeeModule` / `DepartmentModule` |
| 7 | Employee module | `employee.module.ts` | `EmployeeModule` |
| 8 | Employee service | `employee.service.ts` | `EmployeeModule` |
| 9 | Employee controller | `employee.controller.ts` | `EmployeeModule` |
| 10 | Employee List API | `employee-query.dto.ts`, `employee.service.ts` | `EmployeeModule` |
| 11 | Employee Detail API | `employee.controller.ts` | `EmployeeModule` |
| 12 | Create Employee API | `create-employee.dto.ts` | `EmployeeModule` |
| 13 | Update Employee API | `update-employee.dto.ts` | `EmployeeModule` |
| 14 | Frontend Employee List integration | `useEmployees.ts`, `employees/page.tsx` | Frontend |
| 14.1 | List API completion (`department_name`, stats) | `employee.service.ts` | `EmployeeModule` |
| 14.2 | List frontend completion | `Table.tsx`, `Stats.tsx`, `useEmployeeStats.ts` | Frontend |
| 14.3 | Department Lookup API | `department.controller.ts`, `useDepartments.ts` | `DepartmentModule` / Frontend |
| 14.4 | Backend bootstrap verification | `app.module.ts` | App-wide |
| 15 | Frontend Add/Edit integration | `Form.tsx`, `useEmployee.ts`, `useEmployeeMutation.ts` | Frontend |
| 15.5 | CRUD completion (Delete, gender util) | `employee.controller.ts`, `utils/employee.ts` | `EmployeeModule` / Frontend |
| 16 | Excel Template | `import-template.service.ts` | `ImportModule` |
| 17 | Upload API (temporary sync) | `import-upload.service.ts`, `import-history.model.ts` | `ImportModule` |
| 17.5 | Import architecture (docs only) | `.agents/DECISIONS.md` | — (documentation) |
| 18 | RabbitMQ infrastructure | `rabbitmq.module.ts`, `rabbitmq.service.ts` | `RabbitMQModule` |
| 19 | Import Producer | `import-producer.service.ts` | `ImportModule` |
| 20 | Import Consumer | `import-consumer.service.ts` | `ImportModule` |
| 21 | ImportRaw per-row staging status | `import-raw-status.ts` | `ImportModule` |
| 22 | Cron Validation | `import-cron.service.ts`, `import-raw-validation-status.ts`, `import-validation-messages.ts` | `ImportModule` |
| 23 | Import Dashboard | `import-history-query.service.ts`, `useImportHistory.ts`, `ImportHistory.tsx` | `ImportModule` / Frontend |
