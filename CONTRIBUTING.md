# Contributing

Thanks for considering a contribution.

## Ground rules

1. **AGPL-3.0** — by submitting code you agree to license it under AGPL-3.0.
2. **No copyrighted ISO control text** in PRs. Reference control IDs only.
3. **Run the test suite** (`npm test`) before opening a PR.
4. **One concern per PR.** Small, focused changes get merged faster.

## Dev loop

```bash
npm install
cp .env.example .env
npm test
npm start
```

## Code style

- ES2022, CommonJS modules (the codebase has not migrated to ESM yet).
- Two-space indent, single quotes, semicolons.
- No new runtime dependencies without discussion.

## Reporting security issues

Email security@example.invalid — do not open a public issue.
