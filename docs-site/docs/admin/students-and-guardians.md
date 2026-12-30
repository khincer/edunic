---
title: Students and guardians
sidebar_label: Students and guardians
---

# Students and guardians

## Goal

Create a student record and connect it to one or more guardians.

## Prerequisites

- Administrative role. Teachers and parents can read students and guardians, but cannot create or
  change them.
- Confirm the classroom and guardian contact details before registering a student.

## In the app

1. Open `/admin/students` and search **Directorio de estudiantes** for an existing record.
2. In **Nuevo estudiante**, enter the names, date of birth and classroom.
3. Fill **Tutor 1** and add **Tutor 2** if needed. Check that the email addresses are distinct and correct.
4. Submit once. Review the resulting enrollment and guardian links. Protect any temporary credentials.

The form calls `POST /students/register`. The lower-level calls below manage individual records. Creating a standalone guardian record alone does not grant portal access.

## Through the API

Create a student:

```bash
curl -X POST "http://localhost:3000/students" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "dateOfBirth": "2015-04-12"
  }'
```

Update a student (at least one field):

```bash
curl -X PATCH "http://localhost:3000/students/$STUDENT_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "lastName": "Doe-Smith" }'
```

Create a guardian:

```bash
curl -X POST "http://localhost:3000/guardians" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Maria Doe", "phone": "+505 8888 0000" }'
```

Link the guardian to the student:

```bash
curl -X POST "http://localhost:3000/students/$STUDENT_ID/guardians/$GUARDIAN_ID" \
  -H "Authorization: Bearer $TOKEN"
```

List a student's guardians:

```bash
curl "http://localhost:3000/students/$STUDENT_ID/guardians" \
  -H "Authorization: Bearer $TOKEN"
```

Delete a student:

```bash
curl -X DELETE "http://localhost:3000/students/$STUDENT_ID" \
  -H "Authorization: Bearer $TOKEN"
```

Required body fields:

| Call | Body |
|------|------|
| `POST /students` | `firstName`, `lastName`; `dateOfBirth` optional (`YYYY-MM-DD`) |
| `PATCH /students/:studentId` | At least one of `firstName`, `lastName`, `dateOfBirth` |
| `POST /guardians` | `name` (1–150); `phone` optional (max 50) |
| `PATCH /guardians/:guardianId` | At least one of `name`, `phone` |
| `POST /students/:studentId/guardians/:guardianId` | none |

## Expected result

```json
{
  "data": {
    "id": "<student uuid>",
    "firstName": "John",
    "lastName": "Doe",
    "fullName": "John Doe",
    "dateOfBirth": "2015-04-12T00:00:00.000Z",
    "createdAt": "2026-10-18T12:00:00.000Z"
  }
}
```

The link call returns the linked guardian. Lists return `data` plus `hasMore`,
`nextCursor`, and, in offset mode, `meta`.

## If it fails

| Status | Code | Message | Cause |
|--------|------|---------|-------|
| 400 | `VALIDATION_ERROR` | `This field is required` | Empty first or last name |
| 400 | `VALIDATION_ERROR` | `Expected format YYYY-MM-DD` | Bad date of birth |
| 400 | `VALIDATION_ERROR` | `At least one field must be provided` | Empty PATCH |
| 401 | `UNAUTHORIZED` | `Authentication is required` / `Token expired` | Sign in again |
| 403 | `FORBIDDEN` | `You do not have permission to perform this action` | Teacher or parent tried to write |
| 404 | `NOT_FOUND` | `Student not found` / `Guardian not found` | Wrong UUID, or inaccessible record |
| 409 | `CONFLICT` | `Student cannot be deleted while enrollments exist` | Preserve enrollment history and ask the school about corrections |
| 409 | `CONFLICT` | `Guardian is already linked to this student` | The link already exists |
| 409 | `CONFLICT` | `Guardian cannot be deleted while linked to students` | Review family access before changing links |
| 404 | `NOT_FOUND` | `Guardian link for this student was not found` | Nothing to unlink |
