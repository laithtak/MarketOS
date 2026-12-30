# MarketOS

A single-team launch desk for campaign briefs, human review, placement records and opportunity tracking. Designed for a small internal pilot. Uses Node 24, SQLite and browser JavaScript with no third-party runtime packages.

## Run locally

From the repository root, with Node 24 installed, generate temporary credentials and start the server.

```bash
export USERS="$(node -e 'console.log(JSON.stringify(Object.fromEntries(["editor","reviewer"].map(role=>[role,{role,password:require("node:crypto").randomUUID()}]))))')"
echo "$USERS"
node server.mjs
```

Open http://127.0.0.1:3000 in separate browser profiles for editor and reviewer. Keep the generated passwords private. HTTP Basic credentials remain cached by the browser. Use a private profile and close all private windows when done. Changing USERS requires restarting the service.

1. As editor, create a brief with audience, offer, channel and whole-dollar USD budget. Save drafts explicitly before navigating away.
2. Submit the copy. A reviewer other than the creator and submitter can approve or request changes. Refresh after another person acts. Stale writes fail with HTTP 409.
3. Publish approved copy outside MarketOS. Enter the placement reference to mark it live. MarketOS does not verify delivery, send messages or purchase ads.
4. Add accounts and update stages. Open pipeline sums Lead, Qualified and Proposal. Won revenue uses manually recorded Won amounts. Accounts count campaign opportunities and can repeat across campaigns. Avoid double attribution. Budget is planned spend. No ROI is inferred.

Optional AI drafting requires OPENAI_API_KEY and OPENAI_MODEL for a compatible Chat Completions model. Clicking Draft sends title, offer, audience and channel to OpenAI. Check data handling requirements first. Manual copy remains available on failure. Requests time out after 20 seconds and are limited to one per user per 30 seconds per process.

## Deployment checklist

- Build with `docker build -t marketos .`. Run one instance behind an HTTPS reverse proxy. Set ORIGIN to the exact external HTTPS origin without trailing slash. Inject USERS as a secret with unique random passwords of at least 20 characters per account. The local example prints credentials and is for development only.
- Example with exported ORIGIN and USERS and a host reverse proxy
  ```bash
  docker run -d --name marketos --restart unless-stopped -p 127.0.0.1:3000:3000 \
    -v marketos-data:/data -e USERS -e ORIGIN marketos
  ```
- Keep access private. Enforce authentication rate limits, request timeouts, a 32 KiB body cap and TLS at ingress. Preserve Origin and Authorization. Exclude credentials and bodies from logs. Monitor HTTP failures, disk space and GET /health (SQLite query). Revoke credentials by removing the account and restarting.
- Use encrypted local persistent storage. Back up with SQLite online backup, for example `sqlite3 market.db '.backup snapshot.db'` for the local path. Test restore offline with `sqlite3 snapshot.db 'PRAGMA integrity_check'` and launch against a copy using DB. Stop writes before rollback and restore into a fresh volume with the matching image. Retain the original volume.
- Run `node --test test.mjs`. CI also runs smoke.py against Chromium and builds the image. Verify the browser flow and restore on staging before rollout.

## Boundaries

All users share all campaign data and can record placements and deals. Reviewer adds approval privileges. Events track actions, not immutable content revisions. The UI shows the latest eight per campaign from the last 100 global events. The API loads the whole workspace. This is unsuitable for public multi-tenant use or high-volume workloads. Enterprise rollout still needs identity integration, stronger audit retention, load testing, provider verification and operational monitoring. CRM sync, automatic publishing and multi-agent optimization are outside this release.
