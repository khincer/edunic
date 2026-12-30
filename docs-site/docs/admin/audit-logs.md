# Audit logs

Open `/admin/settings/audit-logs` as a director, vice-director or subdirector. Match the action and record to the expected time and actor. Review related changes before treating an event as a correction.

For integration checks use `GET /audit-logs` with the administrative bearer token. Use the [pagination conventions](../reference/api-conventions.md). A 403 indicates an access problem. Do not attach raw logs, student records, credentials or recipient addresses to a support request.
