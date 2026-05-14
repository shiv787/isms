# ISMS Builder

> A self-hosted, open-source Information Security Management System (ISMS) for organisations that want a real compliance tool without a five-figure vendor contract.

![Banner](isms-builder-banner.png)

ISMS Builder gives you the full compliance lifecycle — policies, controls, risks, GDPR, BCM, suppliers, training, audits, incidents — on infrastructure you control. No SaaS lock-in, no per-seat pricing, no data leaving your network.

- **License:** AGPL-3.0
- **Stack:** Node.js 18+, Express, vanilla-JS SPA
- **Storage:** JSON files (dev), SQLite (default prod), MariaDB / MySQL (optional)
- **Auth:** JWT cookies, bcrypt, optional TOTP 2FA
- **Search:** Keyword by default, optional local Ollama (`nomic-embed-text`) for semantic search
- **i18n:** Deutsch, English, Français, Nederlands

## Modules

| Module | What it gives you |
| --- | --- |
| **Templates** | Policies, procedures, releases, incidents, SoAs — versioned with status workflow, attachments, and audit trail |
| **Statement of Applicability** | 313 controls across BSI IT-Grundschutz, EU NIS2, EUCS, EU AI Act, CRA, ISO 9000/9001 (ISO 27001 imported separately) with cross-mapping |
| **Risk Management** | Register, treatment plans, residual scoring, approval workflow, calendar |
| **Security Goals** | KPI tracking, ownership, review cadence |
| **GDPR & Privacy** | VVT (records of processing), AVVs (DPAs), DSFA (DPIAs), TOMs, DSAR, 72-hour breach timer, deletion log |
| **Asset Management** | CIs, ownership, criticality, link to risks |
| **BCM / BCP** | Business Impact Analyses, continuity plans, exercise records |
| **Training Records** | Curricula, attendance, certificates |
| **Supplier Management** | Risk-tiered vendor register with contracts |
| **Legal & Contracts** | Contracts, NDAs, policies, expiry tracking |
| **Incident Inbox** | Public no-login form + internal handling |
| **Governance** | Reviews, actions, management meetings |
| **Audit Findings** | Finding lifecycle with action plans |
| **Acknowledgements** | Policy-acknowledgement campaigns with audit trail |
| **Reports** | Compliance, framework, gap, audit, matrix, CSV export |

## Quick start

```bash
git clone https://github.com/coolstartnow/isms-builder.git
cd isms-builder
npm install
cp .env.example .env
# edit JWT_SECRET in .env (32+ chars)
npm start
```

Open <http://localhost:3000>. Default login: **admin@example.com / adminpass**. Change it immediately.

## Docker

```bash
docker compose up -d
```

State is persisted under the `data/` volume.

## Configuration

See [`.env.example`](.env.example). Required: `JWT_SECRET`. Optional: HTTPS via `SSL_CERT_FILE` + `SSL_KEY_FILE`, SMTP for outbound mail, Ollama host for embeddings.

## RBAC

| Rank | Role | Capabilities |
| --- | --- | --- |
| 1 | `reader` | View only |
| 2 | `editor`, `dept_head` | Edit own department, create templates |
| 3 | `contentowner`, `auditor` | Approve, manage risks/findings |
| 4 | `admin` | Everything, including user & system settings |

## Importing ISO 27001 controls

ISO 27001:2022 control definitions are copyrighted by ISO and cannot ship with this project. Once you have a licensed copy, drop it as JSON and run:

```bash
bash scripts/import-iso-controls.sh path/to/iso-27001-2022.json
```

## Documentation

- [Architecture](docs/architecture/c4-diagrams.md) — C4 diagrams
- [Data model](docs/architecture/data-model.md)
- [OpenAPI spec](docs/architecture/openapi.yaml)
- [Admin console](docs/admin-console.md)
- [Risk policy vs. register](docs/risk-policy-vs-register.md)
- [Template types](docs/template-type-policy.md)

## Development

```bash
npm test              # full Jest suite (runs in-band against an isolated DATA_DIR)
npm run test:coverage # with coverage
npm run security:check
```

## License

AGPL-3.0 — see [LICENSE](LICENSE). Network use counts as distribution. If you run a modified version as a service, you must publish your changes under the same license.
