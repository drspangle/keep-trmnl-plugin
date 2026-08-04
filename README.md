# Google Keep for TRMNL

TRMNL plugin scaffold for showing selected Google Keep notes and checklists on TRMNL OG and TRMNL X.

## What is included

- TRMNL plugin files:
  - `settings.yml`
  - `shared.liquid`
  - `full.liquid`
  - `half_horizontal.liquid`
  - `half_vertical.liquid`
  - `quadrant.liquid`
- A small fetch-compatible endpoint in `src/worker.js`.
- Google Keep normalization and selection logic in `src/keep.js`.
- Tests for checklist flattening, checked-item hiding, note selection, and TRMNL option formatting.

## Architecture

Google Keep access requires OAuth. The TRMNL plugin uses the Polling strategy and passes the TRMNL-managed Google OAuth access token to the companion endpoint:

```text
TRMNL plugin settings
  -> Google OAuth access token
  -> companion endpoint
  -> Google Keep API
  -> compact JSON
  -> Liquid templates
  -> OG / X screen render
```

The companion endpoint does not store Google tokens. It expects a bearer token per request.

## Endpoints

`GET /health`

Returns a basic health response.

`POST /trmnl/options`

Returns Google Keep notes as options for a TRMNL `xhrSelect` field. TRMNL option responses are shaped as:

```json
[
  { "Groceries [list]": "notes/abc123" },
  { "Packing [list]": "notes/def456" }
]
```

`GET /trmnl/notes`

Returns compact render data for the selected notes.

Query parameters:

- `selected_notes`: comma-separated or JSON array of Keep note IDs, for example `notes/abc123,notes/def456`.
- `hide_checked`: `true` or `false`.
- `include_text_notes`: `true` or `false`.

## TRMNL Setup

1. Deploy the companion endpoint and note its base URL.
2. In Google Cloud, enable the Google Keep API and create OAuth credentials for TRMNL's OAuth redirect URL.
3. In TRMNL, create a Private Plugin or Recipe using Polling.
4. Enable OAuth Authentication with Google and include the readonly Keep scope:

```text
https://www.googleapis.com/auth/keep.readonly
```

5. Set the polling URL to:

```text
https://YOUR-ENDPOINT.example.com/trmnl/notes?selected_notes={{ selected_notes | url_encode }}&hide_checked={{ hide_checked }}&include_text_notes={{ include_text_notes }}
```

6. Set polling headers to:

```text
authorization=Bearer {{ oauth_access_token }}
```

7. Use the markup files in this repository for the TRMNL layout tabs.

## Local Checks

```bash
npm test
npm run check
```

`npm run check` extracts the JavaScript from `shared.liquid` and checks its syntax with Node.

## Deployment Notes

The service is written as a standards-based fetch handler and is ready for Cloudflare Workers, but it does not depend on Cloudflare-specific APIs.

For Cloudflare Workers:

```bash
npx wrangler deploy
```

Copy `wrangler.toml.example` to `wrangler.toml` first and update the worker name if needed.

