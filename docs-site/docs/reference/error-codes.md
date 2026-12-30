# API errors

Read the HTTP status and error code before retrying. Record the request ID if available. Omit bearer tokens, private identifiers, request bodies and student records from support messages.

| Status | Response |
|---|---|
| 400 | Check required fields, UUIDs, dates, score range and filters. |
| 401 | Sign in again for a missing, invalid or expired token. Invalid credentials also return 401. |
| 403 | Check the assigned role, classroom or guardian relationship. Never bypass a denied request. |
| 404 | Refresh the allowed list and verify the record still exists. |
| 409 | Check duplicate records or an in-progress idempotency key before retrying. |
| 500–599 | Report the failure. Confirm the result of financial or academic writes before resubmitting. |

See [API conventions](api-conventions.md) and [role permissions](../getting-started/roles-and-permissions.md).
