<div align="center">

# MarketOS

**Plan a campaign, get the copy approved, and track the deals it brings in.**

[![Verify MarketOS](https://github.com/laithtak/MarketOS/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/laithtak/MarketOS/actions/workflows/check.yml)
![Node.js 24](https://img.shields.io/badge/Node.js-24-236347)
![SQLite](https://img.shields.io/badge/Storage-SQLite-18577E)
[![MIT license](https://img.shields.io/badge/License-MIT-555)](LICENSE)

[Quick start](#quick-start) · [Campaign workflow](#campaign-workflow) · [Configuration](#configuration) · [Deployment guide](docs/operations.md)

</div>

MarketOS is an AI-native marketing operating system for planning campaigns, generating on-brand content, coordinating channel delivery and measuring outcomes. Its enterprise goal is to automate the campaign lifecycle while keeping approval, publication and optimization under human control.

> **Internal pilot.** Editors and reviewers work in configurable workspaces. AI and webhook delivery are opt-in. Use the [operations guide](docs/operations.md) before connecting live systems.

## From brief to experiment

| Capability | What the current release does |
| --- | --- |
| Campaign orchestration | Enter up to eight comma-separated channels to create independent drafts in one transaction. Budget applies to each channel. |
| Brand intelligence | Reuse voice guidelines, approved facts and restricted phrases from a previous brief. Submission checks literal phrases, not semantic or legal compliance. |
| AI content workflow | A planner proposes an angle, a writer drafts the copy and a brand editor revises it. A person decides what to submit. |
| Channel execution | After approval an editor can explicitly dispatch to a configured gateway. Manual placement remains available. |
| Performance analytics | Enter cumulative impressions, clicks, conversions and spend. Inspect click rate, conversion per click and cost per conversion. |
| Governed optimization | A rule-based suggestion starts a separate draft with the original baseline. Compare conversion rates after launch. No automatic spend changes or publication. |

## Campaign workflow

```mermaid
flowchart LR
    A[Draft] -->|Submit| B[Review]
    B -->|Request edits| A
    B -->|Approve| C[Approved]
    C -->|Record placement| D[Live]
    D --> E[Measure results]
    E -->|New experiment| A
```

| Step | Who | What happens |
| --- | --- | --- |
| Write the brief | Editor | Define the audience, offer, channel and budget. Write copy or generate a draft. |
| Review the copy | Reviewer | Approve the submission or return it with feedback. Reviewers cannot write campaign copy. |
| Record publication | Either role | Verify publication, then enter the live URL or delivery reference. |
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

**AI data flow.** On editor request, the server calls the same configured OpenAI model three times with different instructions. Inputs include the brief, brand rules and any experiment hypothesis and baseline. No deal records or account names are included automatically. Calls share a 45-second deadline. Editors can continue manually if generation fails.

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
- Workspace filtering is application-level. SSO, durable background workers, native ad platform connectors, automatic attribution and independently audited tenant isolation remain open.

</details>

## License

[MIT](LICENSE) © Laith AlKhdour
