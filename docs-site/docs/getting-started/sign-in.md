# Sign in

1. Open the school address supplied by your administrator. Choose administration at `/admin/login`, teaching at `/teachers/login` or family access at `/parents/login`.
2. Enter your email and password. If you reach the wrong workspace, sign out and check your assigned role with the school.
3. Sign out before leaving a shared device. When a session expires, sign in again. Never forward a bearer token.

## API login

Send JSON to `POST /auth/login` over HTTPS. A synthetic example follows.

```json
{"email":"teacher@example.invalid","password":"<synthetic password>"}
```

Read `data.token` and `data.user` (id, email and role). Later examples use `$TOKEN` for a short-lived test token. The API resolves the user's current role on authenticated requests. Invalid credentials return 401. See [errors](../reference/error-codes.md).
