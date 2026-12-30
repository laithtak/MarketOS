# Deployment checklist

- Build with `docker build -t marketos .`. Run one instance behind an HTTPS reverse proxy. Set ORIGIN to the exact external HTTPS origin without trailing slash. Inject USERS as a secret with unique random passwords of at least 20 characters per account. Use the [local example](../README.md#quick-start) only for development. Set USERS to a JSON object keyed by username, with role and password fields. Include at least one editor and one reviewer.
- Example with exported ORIGIN and USERS and a host reverse proxy
  ```bash
  docker run -d --name marketos --restart unless-stopped -p 127.0.0.1:3000:3000 \
    -v marketos-data:/data -e USERS -e ORIGIN marketos
  ```
- Keep access private. Enforce authentication rate limits, request timeouts, a 32 KiB body cap and TLS at ingress. Preserve Origin and Authorization. Exclude credentials and bodies from logs. Monitor HTTP failures, disk space and GET /health (SQLite query). Revoke credentials by removing the account and restarting.
- Use encrypted local persistent storage. Back up with SQLite online backup, for example `sqlite3 market.db '.backup snapshot.db'` for the local path. Test restore offline with `sqlite3 snapshot.db 'PRAGMA integrity_check'` and launch against a copy using DB. Stop writes before rollback and restore into a fresh volume with the matching image. Retain the original volume.
- Run `node --test test.mjs`. CI also runs smoke.py against Chromium and builds the image. Verify the browser flow and restore on staging before rollout.


## Workspaces

Set the optional `space` field on each USERS entry to a stable workspace ID. Use letters, digits, underscores or hyphens. Missing values and migrated records belong to `default`. Configure an editor and an independent reviewer per space. Check assignments before rollout. The shared database and server credentials remain administrative trust boundaries. Back up before the first start, which adds workspace and reporting tables or columns.

## Channel gateway

DELIVERY_ROUTES accepts a JSON array supplied from a secret manager. Each entry needs a space, channel, HTTPS url and a random secret of at least 32 characters. Match the brief channel case-insensitively. Configure one destination per space and channel. The local test uses a loopback receiver.

An editor must confirm dispatch after approval. The gateway receives a JSON POST with deliveryId, campaign, channel and copy. Verify X-MarketOS-Signature as the hexadecimal HMAC-SHA256 of the raw body with the route secret. Deduplicate using Idempotency-Key and map the destination to the intended publishing account. Keep consent, audience selection and provider credentials in the gateway.

MarketOS records one attempt per campaign before sending. Redirects are rejected. A timeout, crash or non-2xx response requires manual reconciliation. Check the destination by delivery ID before taking further action. A successful HTTP response acknowledges receipt only. Verify the placement before marking it live.

## Measurement

Enter cumulative figures for the same reporting window. Each update stores a snapshot. The UI displays the latest figures and the baseline for a derived experiment. Counts assume at most one conversion per click. Experiment suggestions are heuristics and do not establish statistical significance.
