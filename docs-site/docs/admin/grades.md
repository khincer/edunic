---
title: Grades
sidebar_label: Grades
---

# Grades

## Goal

Submit a grade for an enrollment and correct a grade when needed.

## Prerequisites

- Administrative or teacher access to write. Reads require appropriate record access.
- An existing enrollment UUID.
- An assigned subject and integer score from 0 to 100.

## In the app

1. Open `/admin/grades` and verify the student’s enrollment.
2. Choose the assigned subject. Check the topic belongs to it if provided.
3. Enter the score and submit once. Refresh and verify the saved record before correcting it.

## Through the API

Create a grade:

```bash
curl -X POST "http://localhost:3000/grades" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "enrollmentId": "40000000-0000-0000-0000-000000000001",
    "subjectId": "<subject uuid>",
    "score": 90
  }'
```

Correct a grade:

```bash
curl -X PATCH "http://localhost:3000/grades/$GRADE_ID" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "score": 95 }'
```

Filter by subject:

```bash
curl "http://localhost:3000/grades?subjectId=$SUBJECT_ID&limit=50&sortBy=createdAt&sortOrder=desc" \
  -H "Authorization: Bearer $TOKEN"
```

Delete a grade:

```bash
curl -X DELETE "http://localhost:3000/grades/$GRADE_ID" \
  -H "Authorization: Bearer $TOKEN"
```

Required body fields:

| Call | Body |
|------|------|
| `POST /grades` | `enrollmentId` (UUID), `subjectId` (UUID), `score` (integer 0–100) |
| `PATCH /grades/:gradeId` | At least one of `subjectId`, `topicId`, `score` |

Numeric strings are coerced, so `"score": "90"` is accepted.

## Check the result

Verify the enrollment, subject and score. A missing subjectId or an out-of-range score fails validation. Confirm your assignment if access is denied.
