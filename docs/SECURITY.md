# Credential Safety

This plugin uses the unofficial Google Keep mobile API for personal Gmail accounts. That requires a Google Keep master token. Treat that token like a password.

## What the Token Can Do

The master token can be exchanged for Google service tokens using the Android Google Play Services flow. For this plugin, it is exchanged for a short-lived token that can read Google Keep notes through the private mobile Keep API.

It is more sensitive than a normal read-only OAuth token. Anyone with it may be able to access more of the Google account than this plugin displays.

## Trust Boundary

This plugin has no separate backend that you control. The credential lives in your TRMNL private plugin instance so TRMNL Serverless can use it during refresh.

The TRMNL `password` field is still the right field type because it avoids casual display in the form, but it is not a zero-knowledge secret store. Treat this as a personal-use trust decision. Do not use this design for other people's Google accounts, public Recipes, shared plugin instances, or any setting where you cannot accept TRMNL having server-side access to the credential.

## Required Rules

- Store the token only in the TRMNL private plugin instance field named `Keep Master Token`.
- Keep the TRMNL field type as `password`.
- Keep this as a private plugin.
- Do not publish this as a Recipe with credentials filled in.
- Do not share, duplicate, export, or screenshot a configured plugin instance.
- Do not commit the token to GitHub.
- Do not paste the token into chat, email, tickets, issue trackers, or support forms.
- Do not include the token in screenshots or screen recordings.
- Do not put the token in Polling URL, Polling Headers, Liquid templates, README examples, `.env`, JSON fixtures, or test files.
- Do not enable debug output that prints the Serverless `input` object or custom field values.
- Treat the temporary `oauth_token` cookie used by the local helper as sensitive too. Do not paste it into chat, GitHub, screenshots, or logs.

## Debugging Rules

If the plugin fails after the token is entered:

1. Do not copy raw TRMNL debug logs into chat or GitHub.
2. Do not add `console.log(input)`, `console.log(values)`, or any logging of custom field values.
3. If you need to share an error, delete the token from the TRMNL instance first, reproduce the missing-token or non-secret error, then share only that sanitized error text.
4. Turn off debug logging after setup.

## If the Token Leaks

Immediately:

1. Delete the token from the TRMNL plugin instance.
2. Rotate the credential by generating a new master token.
3. Review Google Account Security for unfamiliar devices, sessions, and third-party access.
4. If you generated the token with a Google App Password, revoke that App Password.
5. If you used your normal Google password by mistake, change the Google account password.

## GitHub Handling

The repository intentionally includes only placeholders and code. It must never contain a real:

- Keep master token
- temporary `oauth_token` cookie from accounts.google.com
- Google account password
- Google App Password
- Google OAuth access or refresh token
- OAuth client secret
- downloaded `credentials.json`
- exported token/cache JSON

The `.gitignore` includes common credential filenames, but `.gitignore` is only a guardrail. Check diffs before every commit.
