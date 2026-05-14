# Admin console

The Admin module gates everything that touches users, system settings, and the audit log. Only users with the `admin` role can reach it.

## What lives where

| Section | API surface | Notes |
| --- | --- | --- |
| Users | `/admin/users` | CRUD. Passwords are bcrypt-hashed at write-time; the response strips `passwordHash`, `totpSecret`, `totpSecretPending`. |
| Custom lists | `/admin/lists`, `/admin/list/:id` | Drop-down values for risk categories, statuses, asset criticality, etc. Reset to seed defaults from the UI. |
| Org settings | `/admin/org-settings` | Single record. Holds organisation name, incident-notify email, brand colour. |
| Modules | `/admin/modules` | Per-module toggles. The frontend hides nav entries that are disabled. |
| Security | `/admin/security` | Password policy minimums, lockout thresholds. |
| Role settings | `/admin/role-settings` | Per-role overrides on the default RBAC ranks. |
| Audit log | `/admin/audit-log` | GET to read, DELETE to clear. Clearing writes a final `clear` entry. |
| Export | `/admin/export` | Single-shot JSON dump of every business collection — useful for backups. |
| Maintenance | `/admin/maintenance/cleanup` | Manually trigger 30-day trash autopurge. |

## Bootstrapping a fresh deployment

1. Start with `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` set in `.env`.
2. First request to `/login` succeeds with those credentials.
3. Change the admin password immediately under Admin → 2FA. Also enable TOTP.
4. Create additional users with non-admin roles.
5. Configure SMTP (if required) so contract-expiry / breach-timer notifications can be sent.
