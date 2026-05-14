# C4 architecture diagrams

C4 is "Context, Containers, Components, Code." The ISMS Builder architecture is small enough to render the first three textually.

## Level 1 — Context

```
                 ┌─────────────────────────┐
                 │     Compliance team      │
                 │  (admin, editor, reader) │
                 └────────────┬────────────┘
                              │ HTTPS (cookie JWT)
                              ▼
                 ┌─────────────────────────┐
   incident      │       ISMS Builder       │       SMTP relay
   reporters ───▶│  (Node.js + Express +    │ ─────▶ (outbound only)
   (no login)    │   vanilla-JS SPA)        │
                 └────────────┬────────────┘
                              │  optional embeddings
                              ▼
                 ┌─────────────────────────┐
                 │    Ollama (local)        │
                 │  nomic-embed-text model  │
                 └─────────────────────────┘
```

## Level 2 — Containers

```
 ┌────────────────────────────────────────────────────────────────┐
 │                       ISMS Builder host                         │
 │                                                                  │
 │   ┌──────────────┐   ┌──────────────────┐   ┌─────────────┐    │
 │   │   Browser    │──▶│   Express API     │──▶│  Data store │    │
 │   │  (SPA, ES2022│   │  (24 route mods,  │   │  json /     │    │
 │   │   no build)  │   │   JWT + RBAC)     │   │  sqlite /   │    │
 │   └──────────────┘   └────────┬─────────┘   │  mariadb    │    │
 │                                │              └─────────────┘    │
 │                                ▼                                  │
 │                       ┌──────────────────┐                       │
 │                       │  AI / scanners   │                       │
 │                       │  (embedder,      │                       │
 │                       │   greenbone)     │                       │
 │                       └──────────────────┘                       │
 └────────────────────────────────────────────────────────────────┘
```

## Level 3 — Components (server/)

| Component | Responsibility |
| --- | --- |
| `index.js` | Boots Express, wires middleware, mounts routes |
| `auth.js` | JWT cookie sessions, RBAC ranks, bcrypt passwords |
| `2faSetup.js` + `totp.js` | TOTP enrolment and verification |
| `rbacStore.js` | Users + audit log persistence |
| `storage.js` | Resolves and initialises the backend |
| `db/database.js` | Dispatches to `jsonStore` / `sqliteStore` / `mariadbStore` |
| `routes/*` | Per-module REST endpoints (templates, soa, risks, gdpr, …) |
| `mailer.js` + `notifier.js` | SMTP + hourly tick for expiring records |
| `ai/embedder.js` + `ai/lexicalSearch.js` | Semantic + lexical search |
| `reports.js` | Compliance / framework / gap / matrix aggregation |

## Trust boundaries

| Boundary | Notes |
| --- | --- |
| Browser ↔ server | All non-public paths require a valid JWT cookie. `SameSite=Lax`, `HttpOnly`, `Secure` in production. |
| Public incident form | The only unauthenticated write path. Rate-limit at the reverse proxy. |
| Outbound SMTP / Ollama | Configurable; off by default. |
