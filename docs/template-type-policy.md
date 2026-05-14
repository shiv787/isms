# Template type — policy

A policy template captures organisational rules that everyone is expected to follow.

## Lifecycle

```
draft  ──▶  review  ──▶  approved  ──▶  retired
                              │
                              └──▶ (acknowledgement campaign optional)
```

Every status transition writes to `templateStatusHistory`. Every body edit
snapshots the previous record into `templateHistory` and bumps `version`.

## Fields

- `title` (required)
- `body` — rich text/markdown
- `status` — see lifecycle above
- `owner` — must approve before move to `approved`
- `entity` — multi-entity scoping
- `tags[]` — for filtering / search
- `parent` — optional template-tree parent

## When to use vs. other types

| Type | When |
| --- | --- |
| `policy` | Rules and intent — what the org wants to enforce. |
| `procedure` | How to actually do something. |
| `standard` | Specific technical requirements (e.g. "TLS 1.2 minimum"). |
| `release` | A frozen versioned snapshot for distribution. |
| `incident` | Records of incident response (consider Findings or the Incident Inbox instead for active triage). |
| `soa` | Statement-of-Applicability artefacts (rare — most teams use the SoA module directly). |

## Acknowledgement campaigns

A policy in `approved` status can be the target of an acknowledgement campaign
under `/acknowledgements`. Each recipient gets a tokenised landing page; sign-in
is not required, so the policy reaches contractors and non-SSO users.
