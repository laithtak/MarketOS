<div align="center">

# MarketOS

**Plan a campaign, get the copy approved, and track the deals it brings in.**

[![Verify MarketOS](https://github.com/laithtak/MarketOS/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/laithtak/MarketOS/actions/workflows/check.yml)
![Node.js 24](https://img.shields.io/badge/Node.js-24-236347)
![SQLite](https://img.shields.io/badge/Storage-SQLite-18577E)
[![MIT license](https://img.shields.io/badge/License-MIT-555)](LICENSE)

[Quick start](#quick-start) · [Campaign workflow](#campaign-workflow) · [Configuration](#configuration) · [Deployment guide](docs/operations.md)

</div>

MarketOS is a go-to-market workspace for a small team. Editors and reviewers share a campaign brief, an approval history, and a sales pipeline. The dashboard shows which campaigns need review and how much revenue the team has recorded.

> **Release status — internal pilot.** All users share one workspace. Your team publishes approved copy through its own channels and records the placement in MarketOS. AI drafting is optional.

## Campaign workflow

```mermaid
flowchart LR
    A[Draft] -->|Submit| B[Review]
    B -->|Request edits| A
    B -->|Approve| C[Approved]
    C -->|Record placement| D[Live]
    D --> E[Track deals]
```

| Step | Who | What happens |
| --- | --- | --- |
| Write the brief | Editor | Define the audience, offer, channel and budget. Write copy or generate a draft. |
| Review the copy | Reviewer | Approve the submission or return it with feedback. Reviewers cannot write campaign copy. |
| Record publication | Either role | Publish externally, then enter the live URL or delivery reference. |
| Track outcomes | Either role | Add accounts, assign deal values and update stages as opportunities progress. |

### Reading the dashboard

For example, a webinar brings in three deals. One is qualified at $4,000, one has a $6,000 proposal, and one closes for $2,500. The dashboard shows **$10,000 in open pipeline** and **$2,500 in won revenue**.

| Metric | Calculation |
| --- | --- |
| Open pipeline | Total value of Lead, Qualified and Proposal deals |
| Won revenue | Total value of deals manually marked Won |
| Accounts | Entries across campaigns. The same account can appear in multiple campaigns. |
| In review | Campaigns awaiting a reviewer’s decision |

Amounts use whole US dollars. Budgets represent planned spend. Record each deal once to avoid double-counting revenue.

## Quick start

Use Node.js 24 from the repository root. The application uses built-in Node modules and SQLite, so there is no package installation step.

```bash
git clone https://github.com/laithtak/MarketOS.git
cd MarketOS
export USERS="$(node -e '
  const users = {}
  for (const role of ["editor", "reviewer"]) {
    users[role] = { role, password: require("node:crypto").randomUUID() }
  }
  console.log(JSON.stringify(users))
')"
echo "$USERS"
node server.mjs
```

1. Open [localhost on port 3000](http://127.0.0.1:3000) and sign in as `editor` with the password printed above.
2. Create a campaign and submit copy. Save unfinished drafts before navigating away.
3. Open the same URL in a separate browser profile and sign in as `reviewer`. Approve the copy or request changes.
4. Refresh the editor view to see the decision. After publication, record the placement and add a deal.

The command prints temporary credentials for local use. HTTP Basic credentials can remain cached until the browser session ends. Use separate private sessions on shared machines.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `USERS` | Required | JSON mapping each username to a role and password of at least 20 characters |
| `DB` | `market.db` | SQLite file path |
| `HOST` / `PORT` | `127.0.0.1` / `3000` | Local server address |
| `ORIGIN` | `http://127.0.0.1:3000` | Exact browser origin for writes. Update it when changing ports. |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Disabled | Enable drafting with a compatible Chat Completions model |

**AI data flow.** When an editor selects **Draft with OpenAI**, MarketOS sends the title, channel, audience and offer to OpenAI. Generated copy follows the same review process as manual copy. If the provider times out after 20 seconds, the editor can continue writing manually.

## Testing and deployment

```bash
node --check public/app.js
node --test test.mjs
docker build -t marketos .
```

[GitHub Actions](https://github.com/laithtak/MarketOS/actions) also runs a two-user browser test covering approval, launch, deal tracking and mobile layout.

For an internal deployment, run one instance behind an HTTPS reverse proxy with persistent storage. Follow the [deployment and recovery checklist](docs/operations.md) before accepting real data.

<details>
<summary><strong>Architecture and operating limits</strong></summary>

- [Server](server.mjs) handles authentication, campaign transitions, SQLite transactions and optional AI calls.
- [Browser UI](public/) uses plain HTML, CSS and JavaScript. Refresh to see another user's changes. Stale writes are rejected.
- [API tests](test.mjs) cover permissions, workflow rules and restart persistence. [Browser tests](smoke.py) exercise the interface.
- The API loads the full workspace. The activity view shows up to eight actions per campaign from the latest 100 global events. It does not retain an immutable copy of each revision.
- Tenant isolation, SSO, CRM synchronization and automatic publishing are outside the current release.

</details>

## License

[MIT](LICENSE) © Laith AlKhdour
