# Data model

Each module persists to a logical "collection." Under the JSON backend that's
one file per collection in `$DATA_DIR/<name>.json`. Under SQLite/MariaDB it's
one table with `(id, data)` columns where `data` is JSON.

## Common shape

Every record carries:

- `id` — opaque hex string assigned on insert
- `createdAt`, `updatedAt` — ISO timestamps
- `entity` — multi-tenant boundary (defaults to `root`)
- `owner` — usually an email

## Collections

| Collection | Owner module | Notes |
| --- | --- | --- |
| `users` | rbac | Includes `passwordHash`, `roles[]`, optional `totpSecret` |
| `auditLog` | rbac | `{ ts, user, action, resource, resourceId, detail }` |
| `entities` | orgUnits | Multi-entity tree; `root` is seeded on first boot |
| `orgUnits` | orgUnits | Departments / teams within an entity |
| `templates` | templates | `type` ∈ {policy, procedure, release, incident, soa, standard}; versioned via `templateHistory` |
| `templateHistory` | templates | Pre-update snapshots |
| `templateStatusHistory` | templates | Status-transition records |
| `templateAttachments` | templates | Multer-managed files in `$DATA_DIR/uploads` |
| `soa` | soa | One row per (framework, control); `applicable`, `status`, `owner` |
| `soaFrameworks` | soa | Admin-configured enabled frameworks |
| `soaCrossmap` | soa | Edges `{ from, to, framework, note }` between control IDs |
| `risks` | risks | Embeds `treatments[]` sub-records keyed by `tpId` |
| `goals` / `assets` / `suppliers` / `training` | generic CRUD | Simple lifecycle |
| `contracts` / `ndas` / `policies` | legal | Contracts carry `expiresAt` watched by the notifier |
| `reviews` / `actions` / `meetings` | governance | `governanceFiles` holds uploads |
| `bcm_bia` / `bcm_plans` / `bcm_exercises` | bcm | `bcmFiles` for uploads |
| `gdpr_vvt` / `gdpr_av` / `gdpr_dsfa` / `gdpr_incidents` / `gdpr_dsar` / `gdpr_toms` | gdpr | Incidents drive the 72-hour breach timer |
| `deletionLog` | gdpr | `dueAt` is surfaced by the notifier and `/calendar` |
| `findings` | findings | Lifecycle: open → in-progress → closed; embeds `actions[]` |
| `acknowledgements` | acknowledgements | Embeds `audience[]` with per-recipient status |
| `ackEvents` | acknowledgements | Immutable signature audit trail |
| `publicIncidents` | public | Submitted via unauthenticated `/public/incident` |
| `guidance` | guidance | Help articles surfaced in the SPA |
| `embeddings` | ai | Vector store for semantic search |
| `trash` | system | Soft-deleted records; 30-day autopurge |
| `customLists` / `orgSettings` / `moduleToggles` / `securitySettings` / `roleSettings` | admin | Configuration |

## Soft delete

Most DELETE handlers move records into `trash` with `{ kind, record, deletedAt, by }`. `/<resource>/:id/restore` puts them back; `/<resource>/:id/permanent` removes them outright. The hourly notifier purges entries older than 30 days.
