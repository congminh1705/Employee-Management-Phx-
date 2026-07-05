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

## Phase 1 - Database Foundation
- [x] Task 1 - Backend Bootstrap & Environment Verification

- [ ] Task 2 - Employee Model
- [ ] Task 3 - Department Model
- [ ] Task 4 - Import History Model
- [ ] Task 5 - Department Associations

## Phase 2 - Employee CRUD

- [ ] Task 6 - Employee Module
- [ ] Task 7 - Employee DTO
- [ ] Task 8 - Validation
- [ ] Task 9 - GET Employees (Search + Pagination + Sort)
- [ ] Task 10 - GET Employee By Id
- [ ] Task 11 - Create Employee
- [ ] Task 12 - Update Employee
- [ ] Task 13 - Delete Employee

## Phase 3 - Excel Import

- [ ] Task 14 - Upload Module
- [ ] Task 15 - File Upload (Multer)
- [ ] Task 16 - Excel Parser
- [ ] Task 17 - Excel Validation
- [ ] Task 18 - Import Employees
- [ ] Task 19 - Import History

## Phase 4 - GraphQL

- [ ] Task 20 - Apollo GraphQL Setup
- [ ] Task 21 - Employee GraphQL Resolver
- [ ] Task 22 - Department GraphQL Resolver
- [ ] Task 23 - Import History Resolver

## Phase 5 - Authentication

- [ ] Task 24 - User Module
- [ ] Task 25 - JWT Authentication
- [ ] Task 26 - Refresh Token
- [ ] Task 27 - Role Authorization

## Phase 6 - Frontend Integration

- [ ] Task 28 - Employee Query Integration
- [ ] Task 29 - Employee Mutation Integration
- [ ] Task 30 - Import GraphQL Integration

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
