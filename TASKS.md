# Employee Management Roadmap

Explain that every future implementation must follow the task list below.

Codex must NEVER skip tasks.

Codex must NEVER create new architecture without user approval.

Codex must NEVER refactor unrelated code.

Codex must NEVER rename folders, modules, files or change the project structure unless explicitly requested.

Codex must ONLY work on the task requested by the user.

If a task requires modifying files outside its scope, Codex must stop and ask for confirmation first.

Each task should be completed independently.

After finishing one task, stop and wait for the next instruction.

## Completed
- [x] Task 1 - Backend Bootstrap & Environment
- [x] Task 2 - Employee Sequelize Model
- [x] Task 3 - Department Sequelize Model
- [x] Task 4 - ImportRaw Migration
- [x] Task 5 - ImportRaw Sequelize Model
- [x] Task 6 - Model Associations
- [x] Task 7 - Employee Module
- [x] Task 8 - Employee Service
- [x] Task 9 - Employee Controller

## Upcoming

### [x] Task 10 - Employee List API

Description

- Create EmployeeQueryDto.
- Implement GET /employees.
- Support keyword search.
- Support department filtering.
- Support sorting.
- Support pagination.
- Validate query parameters using class-validator and class-transformer.
- Use Sequelize query options.
- Keep Controller thin.
- Keep business/query logic inside EmployeeService.
- Follow API_SPEC.md response contract.
- This task provides the complete backend API required for the Employee List page.

### [x] Task 11 - Employee Detail API

- GET /employees/:id

### [x] Task 12 - Create Employee API

- CreateEmployeeDto
- POST /employees

DTO is mandatory.

### [x] Task 13 - Update Employee API

- UpdateEmployeeDto
- PUT /employees/:id

DTO is mandatory.

### [x] Task 14 - Frontend Integration - Employee List

Purpose

- Replace direct GraphQL/PostGraphile calls.
- Frontend must consume GET /employees from NestJS.
- Connect existing Employee List page to the completed Employee List API.
- Remove remaining mock data used by the list page.
- Verify search, filter, sorting and pagination work end-to-end.

### [x] Task 14.1 - Employee List API Completion & Frontend Compatibility

Purpose

- Complete the backend so the Employee List page has everything it needs.
- GET /employees returns department_id and department_name (via association).
- GET /employees supports sortBy + sortDirection (ASC/DESC).
- Implement GET /employees/stats (total, active, inactive).
- Document the enhancements in API_SPEC.md.
- Backend-only + docs; no frontend changes.

### [x] Task 14.2 - Employee List Frontend Completion

Purpose

- Employee List fully consumes the completed NestJS APIs.
- Department column displays department_name (never UUID).
- Sorting sends sortBy + sortDirection (ASC/DESC).
- EmployeeStats consumes GET /employees/stats (never derived from the list).
- Loading/error states for the list and stats.
- Frontend-only; no backend changes.

### [x] Task 14.3 - Department Lookup API

Purpose

- Backend: GET /departments returns { id, name } ordered by name ASC (lookup only).
- Frontend: reusable useDepartments() hook.
- Employee List department filter loads departments dynamically (no hardcoded values).
- Filter displays department name and submits department id to GET /employees.
- Loading/error states for the department dropdown.
- Document GET /departments in API_SPEC.md.

### [x] Task 14.4 - Backend Bootstrap & Runtime Verification

Purpose

- Register all completed modules in AppModule (EmployeeModule, DepartmentModule).
- Bootstrap Sequelize (SequelizeModule.forRoot) reusing the existing .env config; register all models (Employee, Department, ImportRaw).
- Verify ConfigModule and Dependency Injection.
- Runtime verification: app starts, all routes mapped and reachable.
- No new APIs, no business logic changes, no schema changes.
- Note: live DB-backed responses could not be verified — no PostgreSQL available in this environment (ECONNREFUSED on 127.0.0.1:5432).

### [x] Task 15 - Frontend Integration - Employee Add/Edit

Purpose

- Connect GET /employees/:id (Edit loads real data via useEmployee()).
- Connect POST /employees (Add) and PUT /employees/:id (Edit) via useEmployeeMutation().
- Department dropdown reuses useDepartments() (name shown, id submitted).
- Reuse existing frontend validation; display API_SPEC field/general errors.
- Loading, error, and success (navigate + refresh) handling.
- Remove Add/Edit mock data and temporary GraphQL.
- Frontend-only; no backend changes.

### [x] Task 15.5 - Employee CRUD Completion & UI Fixes

Purpose

- Backend: DELETE /employees/:id (thin controller, logic in EmployeeService, UUID validation + 404 per API_SPEC).
- Frontend: wire the Edit page Delete button (confirm → DELETE → redirect + auto-refresh).
- Gender mapping consolidated into a single shared helper (utils/employee.ts), used by List/Create/Edit; convention 1=Nam, 2=Nữ.
- Row number computed from pagination: (page - 1) * pageSize + index + 1 (no id/UUID/random).
- Auto-refresh after Create/Update/Delete (navigate to list which refetches).
- Frontend-only + one backend DELETE endpoint; no schema/contract changes elsewhere.

### [x] Task 16 - Excel Template

Purpose

- Download Excel template.
- API for template download.
- Frontend "Download Template".
- Template format becomes the single source of truth for Import.

### [x] Task 17 - Import Upload API (Temporary Synchronous)

Purpose

Upload ONLY.

This task MUST ONLY:

- upload file
- save file
- create ImportHistory
- return importId

Explicitly DO NOT:

- read Excel
- validate Excel
- insert ImportRaw
- insert Employee
- use RabbitMQ

Upload remains synchronous.

Notes

- This task is intentionally synchronous.
- Responsibilities:
  - upload file
  - save file
  - create ImportHistory
  - return importId
- MUST NOT:
  - read Excel
  - validate business rules
  - insert ImportRaw
  - insert Employee
  - publish RabbitMQ message
- This Upload API will become the Producer in Task 19.

### [x] Task 17.5 - Import Architecture

Documentation task only.

No code.

Document the architecture for Import:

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

This task establishes the permanent architecture before implementation.

### [x] Task 18 - RabbitMQ Infrastructure

Purpose

Prepare RabbitMQ only.

Includes

- Docker
- RabbitMQ connection
- Queue
- Exchange
- Routing Key
- NestJS configuration
- Connection verification

Explicitly DO NOT implement Import business logic.

### [x] Task 19 - Import Producer

Modify the Upload API.

Instead of processing Excel, the Upload API MUST:

Upload
↓
Save file
↓
Create ImportHistory
↓
Publish Import Job
↓
Return Success immediately

No Excel processing.

### [x] Task 20 - Import Consumer

Consumer receives Import Job.

Consumer responsibilities:

- receive message
- read Excel
- validate file structure
- parse rows
- insert ImportRaw
- update ImportHistory

Consumer is the ONLY component allowed to read Excel.

Consumer validates ONLY:

- Excel template format
- column count
- header format
- empty rows
- parse errors
- file reading errors

Consumer MUST NOT:

- validate business rules
- validate duplicate employee
- validate department existence
- validate email uniqueness
- insert Employee

Those responsibilities belong exclusively to Task 22.

Consumer is the ONLY component allowed to:

- read Excel
- parse Excel
- insert ImportRaw

### [x] Task 21 - ImportRaw Processing

Continue Import business logic.

Process:

Consumer
↓
ImportRaw
↓
Error information
↓
Status

No Employee insertion yet.

### [x] Task 22 - Cron Validation

Cron validates ImportRaw.

Responsibilities

- validate business rules
- validate duplicate data
- validate Department
- insert Employee
- update ImportRaw status
- update ImportHistory progress

Cron is the ONLY component allowed to insert Employee during Import.

### [x] Task 23 - Import Dashboard

Purpose

Integrate backend APIs into the existing frontend Import History page.

Includes:

- Import History API integration
- Import Detail API integration
- Progress display
- Success display
- Failed display
- Error Details
- Refresh
- Retry-ready architecture (future only)

Note: Frontend UI already exists. This task focuses ONLY on backend integration and API consumption.

## Roadmap Notes

- Week 3 is considered complete ONLY after Task 15.5.
- Week 4 begins with Task 16 (Import).
- Import follows a permanent Producer/Consumer/Cron pipeline (see DECISIONS.md, 2026-07-15).
- RabbitMQ infrastructure (Task 18) is prepared before it is used by the Producer (Task 19).

# Workflow

1. Only implement the task explicitly requested by the user.

2. Never implement future tasks in advance.

3. Never modify project architecture.

4. Never rename files or folders.

5. Never move files.

6. Never remove existing features unless requested.

7. Never rewrite completed modules.

8. Only edit files required for the current task.

9. If more files are required than expected, ask for confirmation before proceeding.

10. Preserve all existing project behavior.

11. Keep responses and code changes minimal.

12. Optimize for low token usage.

13. Mark completed tasks by changing "[ ]" to "[x]" only after the implementation is finished.

14. After completing a task, stop immediately and wait for the next instruction.
