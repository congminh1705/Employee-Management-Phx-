# API Specification

## Purpose

This document defines the official API contract for the project.

Every backend endpoint must follow this specification.

Frontend integration must also follow this specification.

If this document conflicts with implementation, the implementation must be updated to match this document, unless the user explicitly approves otherwise.

## Success Response

Every successful response must follow this single standard format:

```json
{
  "success": true,
  "data": {},
  "message": ""
}
```

- **success** — Boolean. Always `true` for a successful response.
- **data** — The returned payload (object, array, or `null` when there is nothing to return).
- **message** — Optional human-readable message describing the result.

## Error Response

Every error response must follow this single standard format:

```json
{
  "success": false,
  "message": "",
  "errors": []
}
```

- **success** — Boolean. Always `false` for an error response.
- **message** — Human-readable summary of the error.
- **errors** — Array of error detail entries. May be empty when there are no field-level details.

## Validation Error

Validation failures must follow this format:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "",
      "message": ""
    }
  ]
}
```

- **success** — Boolean. Always `false`.
- **message** — Always `"Validation failed"` for validation errors.
- **errors** — Array of validation problems, each entry containing:
  - **field** — The name of the field that failed validation.
  - **message** — Human-readable reason the field is invalid.

## Pagination Response

Paginated results must follow this single format:

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "pageSize": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

- **success** — Boolean. Always `true` for a successful paginated response.
- **data** — Array containing the current page of results.
- **pagination** — Pagination metadata:
  - **page** — Current page number (1-based).
  - **pageSize** — Number of items requested per page.
  - **total** — Total number of items across all pages.
  - **totalPages** — Total number of pages available.

## HTTP Status Codes

The project uses the following standard HTTP status codes:

- **200 OK** — Successful request that returns data.
- **201 Created** — A resource was successfully created.
- **204 No Content** — Successful request with no response body.
- **400 Bad Request** — Malformed request or failed validation.
- **404 Not Found** — The requested resource does not exist.
- **409 Conflict** — The request conflicts with the current state (e.g. duplicate unique value).
- **500 Internal Server Error** — An unexpected server-side error.

## DTO Rules

- All POST APIs must use a DTO.
- All PUT APIs must use a DTO.
- Validation belongs in the DTO.
- Controllers never perform validation.

## Controller Rules

Controllers:

- receive the request
- validate the DTO
- call the Service
- return an API_SPEC response

Controllers never contain business logic.

## Service Rules

Services:

- contain business logic
- access the database
- never return an Express Response
- never access the Request object

## Versioning

Current version: **v1**

Future APIs must remain compatible.

## Employees Endpoints

These endpoint notes document enhancements only. They do not change the
general response contracts defined above.

### GET /employees

Returns a paginated employee list following the **Pagination Response** format.

Query parameters:

- **keyword** — optional. Case-insensitive search across employee code, first name, last name and email.
- **department** — optional. Filters by `department_id`.
- **page** — optional. 1-based page number (default 1).
- **pageSize** — optional. Items per page (default 10).
- **sortBy** — optional. Column name to sort by.
- **sortDirection** — optional. Sort direction. Allowed values: `ASC`, `DESC` (default `ASC`). Applied together with `sortBy`.

Each item in `data` preserves all Employee fields and additionally includes:

- **department_id** — the employee's department id (unchanged, still present).
- **department_name** — the related department name from the Employee–Department association, or `null` when the employee has no department.

### GET /employees/stats

Returns aggregate employee counts. Follows the **Success Response** format. No pagination, no filtering.

```json
{
  "success": true,
  "data": {
    "total": 100,
    "active": 90,
    "inactive": 10
  },
  "message": ""
}
```

- **total** — total number of employees.
- **active** — employees with `status = 1`.
- **inactive** — all remaining employees (`total - active`).

## Departments Endpoints

### GET /departments

Lookup endpoint for department selection. Follows the **Success Response** format. No pagination, no filtering.

Returns all departments ordered by `name` ascending. Each item contains only the fields required for selection:

```json
{
  "success": true,
  "data": [
    {
      "id": "…",
      "name": "…"
    }
  ],
  "message": ""
}
```

- **id** — department id (submit this value back to `GET /employees` as the `department` filter).
- **name** — human-readable department name (for display).

## Import Endpoints

### GET /imports/template

Downloads the official Employee Import Excel template. This endpoint returns a
binary file, not the standard **Success Response** envelope.

**Purpose:** provide the single source-of-truth template used by every future
Import task (Upload, Consumer, Cron Validation).

**Request:** no parameters.

**Response:** binary `.xlsx` file stream.

- **Content-Type**: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- **Content-Disposition**: `attachment; filename="employee_import_template_v1.xlsx"`
- **Cache-Control**: `no-store`
- **Downloaded filename**: `employee_import_template_v1.xlsx`

The workbook contains exactly ONE worksheet, `Employees`, as defined in
AGENT.md ("Employee Import Template"). The columns, in fixed order, are:

Employee Code, Last Name, First Name, Gender, Date of Birth, Start Date,
Phone, Email, Address, Department

This column order is permanent and must never change without updating this
document first.

**Department column** — the value MUST be the Department Name (e.g. `Phòng
nghiên cứu`), never a Department UUID and never a Department Code.

**Last Name / First Name convention** — these columns follow the Employee
table naming convention, not a literal "surname / given name" split:

- Last Name: `Nguyễn Văn`
- First Name: `A`

### POST /imports/upload

Uploads an Excel file and creates an `ImportHistory` record. This endpoint is
**intentionally synchronous** and is temporary — it does not read the
workbook, validate its structure, validate business rules, or insert any
data other than the `ImportHistory` record itself. Task 19 will evolve this
endpoint into a Producer that publishes a queue message instead.

**Request:** `multipart/form-data`

- **field name**: `file`
- **accepted extension**: `.xlsx` only — any other extension is rejected.
- **maximum size**: configurable, default `10 MB` (`IMPORT_MAX_FILE_SIZE_MB` env var).

**Success Response** — follows the **Success Response** format:

```json
{
  "success": true,
  "data": {
    "importId": "...",
    "status": "UPLOADED"
  },
  "message": ""
}
```

- **importId** — the created `ImportHistory` id.
- **status** — always `"UPLOADED"` for this endpoint.

**Validation Response** — follows the **Validation Error** format for each
case below:

- No file provided:
  ```json
  {
    "success": false,
    "message": "Validation failed",
    "errors": [{ "field": "file", "message": "File is required" }]
  }
  ```
- Wrong extension:
  ```json
  {
    "success": false,
    "message": "Validation failed",
    "errors": [{ "field": "file", "message": "Only .xlsx files are accepted" }]
  }
  ```
- File exceeds the maximum size:
  ```json
  {
    "success": false,
    "message": "Validation failed",
    "errors": [{ "field": "file", "message": "File exceeds the maximum allowed size of 10 MB" }]
  }
  ```

### GET /imports/history/latest

Returns a summary of the most recently uploaded import (the single `ImportHistory`
record with the newest `created_at`). Follows the **Success Response** format.
Backs the Import History page's progress banner and stat cards — the frontend
must not compute any of these values itself.

**Request:** no parameters.

**Response:**

```json
{
  "success": true,
  "data": {
    "importId": "...",
    "fileName": "...",
    "status": "VALIDATING",
    "progress": 42,
    "totalRecords": 100,
    "successRecords": 30,
    "failedRecords": 12,
    "createdAt": "...",
    "updatedAt": "..."
  },
  "message": ""
}
```

- **importId** — the `ImportHistory` id. Pass this to `GET /imports/history/:id/records`.
- **status** — one of `UPLOADED`, `QUEUED`, `PROCESSING`, `VALIDATING`, `SUCCESS`, `FAILED` (same label set as the upload endpoint). No other status value is ever returned.
- **progress** — integer percentage `round((successRecords + failedRecords) / totalRecords * 100)`, maintained by Cron Validation (Task 22).
- **data** is `null` when no `ImportHistory` exists yet.

### GET /imports/history/records

Returns a paginated list of **every** `ImportRaw` row ever staged, across all
uploads (one row per employee parsed from any import's Excel file, newest
first by default). Follows the **Pagination Response** format. Backs the
Import History page's employee table — the table is the permanent,
cross-upload employee history, not scoped to a single upload.

**Request:** no path parameter (unlike `GET /imports/history/:id/records` below).

Query parameters:

- **keyword** — optional. Case-insensitive search across Employee Code, Last Name, First Name, Email and Phone.
- **status** — optional. Filters by validation outcome. Allowed values: `valid`, `invalid`, `pending`.
- **page** — optional. 1-based page number (default 1).
- **pageSize** — optional. Items per page (default 10).
- **sortBy** — optional. Column name to sort by (default `created_at`).
- **sortDirection** — optional. `ASC` or `DESC` (default `ASC` when `sortBy` is given; the default `created_at` sort is `DESC`).

**Response:** same shape as `GET /imports/history/:id/records` below.

### GET /imports/history/:id/records

Returns a paginated list of `ImportRaw` rows belonging to one `ImportHistory`
(one row per employee parsed from that import's Excel file). Follows the
**Pagination Response** format. Kept for backward compatibility; the Import
History page's employee table now uses `GET /imports/history/records`
instead.

**Request:**

- **id** (path) — the `ImportHistory` id (UUID).

Query parameters:

- **keyword** — optional. Case-insensitive search across Employee Code, Last Name, First Name, Email and Phone.
- **status** — optional. Filters by validation outcome. Allowed values: `valid`, `invalid`, `pending`.
- **page** — optional. 1-based page number (default 1).
- **pageSize** — optional. Items per page (default 10).
- **sortBy** — optional. Column name to sort by (default `id`).
- **sortDirection** — optional. `ASC` or `DESC` (default `ASC`).

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "...",
      "employeeCode": "...",
      "lastName": "...",
      "firstName": "...",
      "department": "...",
      "email": "...",
      "phone": "...",
      "address": "...",
      "status": "invalid",
      "note": "Department does not exist"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 10,
    "total": 100,
    "totalPages": 10
  }
}
```

- **department** — the raw Department name as staged in `ImportRaw` (never a resolved id).
- **status** — one of `valid`, `invalid`, `pending`, mapped from `ImportRaw.validation_status` (Task 22).
- **note** — `ImportRaw.error_message` when `status` is `invalid`; `null` otherwise.
