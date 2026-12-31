# Administration

Use [sign-in](../getting-started/sign-in.md) and open `/admin/dashboard`. Compare the school summary with current enrollments. The API overview is `GET /dashboard/admin`.

1. Check [school settings](school-settings.md), then configure [periods](academic-periods.md), teachers and subjects.
2. Review [students and guardians](students-and-guardians.md) and [enrollments](enrollments.md) before recording [attendance](attendance.md) and [grades](grades.md).
3. Use [workflows](workflows.md) for assignments, events and messages. Review [reports](reports.md) and [audit history](audit-logs.md).

## Tuition and receipts

At `/admin/payments`, check the student and amount before recording a payment. Verify the balance and receipt before retrying an interrupted request. The API exposes `POST /payments`, `GET /payments/balances` and `GET /payments/:paymentId/receipt`. These are school payments.
