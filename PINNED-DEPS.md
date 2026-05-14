# Pinned dependency rationale

| Package | Pin reason |
| --- | --- |
| `express@^4.18.2` | Express 5 has breaking changes around async error propagation; staying on 4.x until route handlers are audited. |
| `bcryptjs@^2.4.3` | Pure-JS — avoids the native-build pain of `bcrypt` on Alpine and Apple Silicon. |
| `better-sqlite3@^12` | Synchronous API simplifies migrations and there's no hot-path that benefits from async. |
| `pdf-parse@1.1.1` | Pinned exact — 1.1.2 has an unfixed prototype-pollution warning. |
| `multer@^2` | v2 fixes the `req.files` handling under newer Node versions. |
| `mysql2@^3` | Optional; only loaded when `STORAGE_BACKEND=mariadb`. |

When raising a pin, run `npm run security:check` and the full Jest suite.
