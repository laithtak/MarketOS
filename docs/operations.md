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

