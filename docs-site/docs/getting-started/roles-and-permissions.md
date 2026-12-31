# Roles and permissions

One account has one current role. The administrative group includes `director`, `vice_director` and `subdirector`. They currently share the administrative surface. The admin audience and /admin path refer to this group.

| Area | Administration | Teacher | Parent |
|---|---|---|---|
| [School settings](../admin/school-settings.md), audit and extensions | Manage settings and read audit | No | No |
| Feature flags | Read and update | Read | Read |
| Teachers, subjects and students | Manage | Assigned scope | Linked children only |
| Grades and attendance | Read and record | Assigned records | Linked records, read only |
| Assignment and event publishing | Classroom or school | Assigned classroom | View relevant items |
| Reports | School scope | Assigned scope | Linked children, no history list |
| Tuition | Record and review | No | Linked payments and receipts |

These are access boundaries to enforce. Verify enrollment changes and message recipients before real use. Report unexpected access without sharing student details. Student sign-in is deferred.
