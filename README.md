# Google Keep for TRMNL

TRMNL plugin scaffold for showing selected Google Keep notes and checklists on TRMNL OG and TRMNL X.

## What is included

- TRMNL plugin files:
  - `settings.yml`
  - `transform.js`
  - `shared.liquid`
  - `full.liquid`
  - `half_horizontal.liquid`
  - `half_vertical.liquid`
  - `quadrant.liquid`
- Google Keep normalization and selection logic in `src/keep.js`.
- Tests for checklist flattening, checked-item hiding, note selection, and TRMNL transform formatting.

## Architecture

Google Keep access requires OAuth. The plugin uses TRMNL's Polling strategy, TRMNL-managed OAuth, and the Serverless Node transform:

```text
TRMNL plugin settings
  -> Google OAuth access token
  -> Google Keep API
  -> TRMNL Serverless transform.js
  -> compact JSON
  -> Liquid templates
  -> OG / X screen render
```

No Cloudflare Worker or companion service is required for screen rendering.

## Current Selection Model

The plugin shows all fetched Google Keep notes by default. To pin specific notes, set `Notes to Show` to comma-separated Google Keep note IDs or exact note titles.

After the first successful refresh, open the Markup Editor and inspect `available_notes` under Your Variables. Each entry includes:

```text
id
title
kind
open
total
updated_at
```

TRMNL's public docs document OAuth token injection for polling headers. They do not currently document OAuth-backed headers for `xhrSelect` option endpoints, so this avoids a hosted options proxy until that behavior is confirmed.

## TRMNL Setup

1. In TRMNL, create a Private Plugin using Polling.
2. Enable OAuth Authentication and copy the TRMNL OAuth Redirect URL.
3. In Google Cloud, enable the Google Keep API.
4. Create an OAuth Web client using the TRMNL redirect URL.
5. In TRMNL, configure OAuth:

```text
Authorization URL: https://accounts.google.com/o/oauth2/v2/auth
Token URL: https://oauth2.googleapis.com/token
OAuth Scopes: https://www.googleapis.com/auth/keep.readonly
Token Field Name: access_token
Expiry Field Name: expires_in
Expiry Strategy: expireIn
Token Auth Method: body
Token Body Format: form
```

6. Set the polling URL to:

```text
https://keep.googleapis.com/v1/notes?pageSize=100&filter=trashed%3Dfalse
```

7. Set polling headers to:

```text
authorization=Bearer {{ oauth_access_token }}&accept=application/json
```

8. Paste `transform.js` into the Serverless tab and select Node.
9. Paste the Liquid files into their matching layout tabs.
10. Save, connect Google OAuth, then Force Refresh.

If you connect this repo through TRMNL GitHub Sync, TRMNL can version settings, form fields, markup layouts, and Serverless code as commits.

## Local Checks

```bash
npm test
npm run check
```

`npm run check` extracts the JavaScript from `shared.liquid` and checks its syntax with Node.
It also executes `transform.js` against sample Google Keep data.
