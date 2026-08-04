# Keep on TRMNL

TRMNL private plugin for showing selected Google Keep notes and checklists on TRMNL OG and TRMNL X.

This version is for personal Gmail accounts. It uses the unofficial Google Keep mobile API through TRMNL Serverless. It does not use the official Google Keep API because personal Gmail accounts cannot authorize the official Keep scopes through normal OAuth consent.

## What is included

- TRMNL plugin files:
  - `settings.yml`
  - `transform.js`
  - `shared.liquid`
  - `full.liquid`
  - `half_horizontal.liquid`
  - `half_vertical.liquid`
  - `quadrant.liquid`
- A local helper to obtain the required Keep master token:
  - `scripts/get-keep-master-token.py`
- A 512x512 SVG plugin icon:
  - `assets/keep-on-trmnl-icon.svg`
- Tests for checklist flattening, checked-item hiding, note selection, and TRMNL transform formatting.

## Architecture

The plugin stores the Google Keep master token in a TRMNL password field. On each refresh, Serverless exchanges that token for a short-lived Keep auth token and calls the private mobile Keep API.

```text
TRMNL private plugin password field
  -> TRMNL Serverless transform.js
  -> Google Android auth token exchange
  -> private Google Keep mobile API
  -> compact JSON
  -> Liquid templates
  -> OG / X screen render
```

No Cloudflare Worker or companion service is required for screen rendering.

## Security Warning

The Keep master token is sensitive. Treat it like a password.

This design stores the token in your TRMNL private plugin instance so TRMNL Serverless can exchange it for short-lived Keep tokens. The `password` field reduces casual UI exposure, but this is still a trust decision: do not use this plugin unless you are comfortable storing that credential in TRMNL for your own private account.

Do not commit it, paste it into chat, put it in a URL/header/template, include it in screenshots, enable logs that print settings, or publish/share a plugin instance with the value filled in.

Read [docs/SECURITY.md](docs/SECURITY.md) before entering the token into TRMNL.

## Selection Model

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

## TRMNL Setup

1. In TRMNL, create a Private Plugin using Polling.
2. Do not enable TRMNL OAuth for this plugin.
3. Set Serverless Language to Node.
4. Set the polling URL to TRMNL's small sample JSON endpoint. Serverless does the real Keep fetch:

```text
https://trmnl.com/custom_plugin_example_data.json
```

5. Leave polling headers and polling body blank.
6. Add the custom fields from `settings.yml`.
7. Paste `transform.js` into the Serverless tab.
8. Paste the Liquid files into their matching layout tabs.
9. Upload `assets/keep-on-trmnl-icon.svg` as the plugin icon if the private plugin editor asks for one.
10. Save.

The title bar also embeds the same icon directly in `shared.liquid`, so the rendered TRMNL view does not depend on the icon file being externally hosted.

## Get a Keep Master Token

Generate the token locally. Do not generate it in TRMNL, GitHub, or chat.

1. Install the helper dependency:

```bash
python -m pip install gkeepapi
```

2. Run:

```bash
python scripts/get-keep-master-token.py
```

3. The helper opens Google's embedded setup page. Sign into the same Google account there.
4. After sign-in, the page may keep spinning. That is expected.
5. Open browser developer tools and copy the temporary cookie named `oauth_token`:
   - Chrome or Edge: `F12` > Application > Cookies > `https://accounts.google.com` > `oauth_token`
6. Paste only the cookie value into the helper prompt. It is hidden while you type.
7. Copy the output into the TRMNL private plugin instance fields:

```text
Google Email
Android ID
Keep Master Token
```

The helper prints the master token once and does not write it to disk.

After copying the value into TRMNL, close the terminal window or clear the visible output. Do not save the output to a text file.

## GitHub Sync

It is safe to connect this repository through TRMNL GitHub Sync only if no plugin instance credentials are exported or committed. Keep credentials live in the installed private plugin instance, not in this repo.

Before every commit, check that the diff contains only placeholders, code, docs, and test fixtures. A real Keep master token, temporary `oauth_token` cookie, Google App Password, OAuth token, OAuth client secret, or exported credential JSON must never appear in GitHub.

## Local Checks

```bash
npm test
npm run check
```

`npm run check` extracts the JavaScript from `shared.liquid` and checks its syntax with Node.
It also executes `transform.js` against sample private Keep API data without using real credentials.

## References

- [TRMNL Serverless](https://help.trmnl.com/en/articles/14130649-serverless)
- [TRMNL custom form fields](https://help.trmnl.com/en/articles/10513740-custom-plugin-form-builder)
- [gkeepapi documentation](https://gkeepapi.readthedocs.io/en/latest/)
- [gkeepapi repository](https://github.com/kiwiz/gkeepapi)
