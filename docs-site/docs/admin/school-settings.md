# School settings

Open `/admin/settings` with an administrative account. Use `/admin/settings/edit` to review school name and sender identity. Confirm reply-to ownership before changing it. Read the saved profile again.

| Operation | API |
|---|---|
| Read or update the one school | `GET /school-profile`, `PATCH /school-profile` |
| List or change local flags | `GET /feature-flags`, `PATCH /feature-flags/:featureKey` |
| List or register extensions | `GET /extensions`, `POST /extensions` |
| Update extension | `PATCH /extensions/:extensionKey` |
| Set or remove configuration | `PUT /extensions/:extensionKey/config`, `DELETE /extensions/:extensionKey/config` |

Use `/admin/settings/feature-flags` and `/admin/settings/extensions`. Any authenticated role may read flags. Changes require administrative access. There is no create, list or delete operation for schools. If the profile is missing, stop and contact the installation operator. Never run demo setup to repair it.

See [audit logs](audit-logs.md).
