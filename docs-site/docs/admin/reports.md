---
title: Reports
sidebar_label: Reports
---

# Reports

## Goal

Read a student's academic summary for a year and download the PDF version.

## Prerequisites

- Use an administrative account here. Teachers and parents can request reports within their authorized scope.
- The student UUID.
- The report year (2000–2100). The API requires it; the app supplies the active period's
  year, or the current year when there is no active period.

## In the app

1. Open `/admin/reports` and select the student and year.
2. Review the summary and check the PDF before sharing.

## Through the API

JSON summary:

```bash
curl "http://localhost:3000/reports/students/$STUDENT_ID/academic-summary?year=2026" \
  -H "Authorization: Bearer $TOKEN"
```

PDF:

```bash
curl "http://localhost:3000/reports/students/$STUDENT_ID/academic-summary/pdf?year=2026" \
  -H "Authorization: Bearer $TOKEN" \
  --output student-report.pdf
```

Required query parameter: `year` (integer 2000–2100). There is no request body.

## Expected result

The JSON endpoint returns the envelope:

```json
{
  "data": {
    "year": 2026,
    "student": {
      "id": "<uuid>",
      "firstName": "John",
      "lastName": "Doe",
      "fullName": "John Doe",
      "dateOfBirth": "2015-04-12T00:00:00.000Z"
    },
    "annualAverage": 82.33,
    "annualSubjects": [
      { "subject": "Mathematics", "average": 90 },
      { "subject": "Science", "average": 74.67 }
    ],
    "termAverages": [
      {
        "academicPeriodId": "<uuid>",
        "term": 1,
        "average": 82.33,
        "promotionStatus": "promoted",
        "subjects": [{ "subject": "Mathematics", "average": 90 }]
      }
    ],
    "enrollments": [
      {
        "enrollmentId": "<uuid>",
        "academicPeriodId": "<uuid>",
        "term": 1,
        "status": "active",
        "promotionStatus": "promoted"
      }
    ]
  }
}
```

Averages are rounded to two decimals and are `null` when the student has no grades in the
year. The PDF endpoint returns `Content-Type: application/pdf` with
`Content-Disposition: attachment` and the same data rendered as a document.

## If it fails

| Status | Code | Message | Cause |
|--------|------|---------|-------|
| 400 | `VALIDATION_ERROR` | Zod message for `year` | Missing year, non-numeric year, or out of range |
| 401 | `UNAUTHORIZED` | `Authentication is required` / `Token expired` | Sign in again |
| 403 | `FORBIDDEN` | `You do not have permission to perform this action` | Role not in admin, teacher, parent |
| 404 | `NOT_FOUND` | `Student not found` | Wrong student UUID or inaccessible record |

## History and export

Staff can review `GET /reports/history`. Use `GET /reports/export.csv` within your authorized scope. Verify year, student and recipient before sharing any file. Official MINED formats require school approval.
