# Synthetic school walkthrough

Use the [isolated demo](deployment/demo-environment.md) and operator-provided test accounts only. Record the release and use fictitious students. Disable external email.

1. Sign in at /admin/login as a director. Open /admin/settings, confirm the single profile and inspect local flags and extensions. Check audit access.
2. Prepare two classrooms, a subject, period, teacher and two families with separate enrollments. Verify /admin/dashboard totals against the synthetic roster.
3. In a separate session use /teachers/login. Verify only assigned work, enter attendance and a grade, then check the family view at /parents/login. Confirm the other child's report cannot be opened by changing the ID.
4. Check an in-app notification, a simulated email failure and a payment receipt. Refresh each screen and verify expected state. Sign out and confirm protected data cannot be retrieved again.
5. Record mismatches without copying private data. Cross-installation tests require a second isolated installation.
