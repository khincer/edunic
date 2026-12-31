---
title: Submit grades
sidebar_label: Grades
---

# Submit grades

## Goal

Record one subject score for each student in a classroom.

## Prerequisites

- Signed in at `/teachers/login` as a teacher or admin.
- A classroom with active enrollments.
- An assigned subject and integer score from 0 to 100.

## In the app

1. Open `/teachers` and verify the student’s enrollment.
2. Choose the assigned subject. Check the topic belongs to it if provided.
3. Enter the score and submit once. Refresh and verify the saved record before correcting it.

## Through the API

```bash
curl -X POST "http://localhost:3000/grades" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "enrollmentId": "<enrollment uuid>",
    "subjectId": "<subject uuid>",
    "score": 88
  }'
```

Read the grades you have submitted:

```bash
curl "http://localhost:3000/grades?subjectId=$SUBJECT_ID&limit=25" \
  -H "Authorization: Bearer $TOKEN"
```

Required body fields: `enrollmentId` (UUID), `subjectId` (UUID), `score`
(integer 0–100). Numeric strings are coerced.

## Check the result

Verify the enrollment, subject and score. A missing subjectId or an out-of-range score fails validation. Confirm your assignment if access is denied.
