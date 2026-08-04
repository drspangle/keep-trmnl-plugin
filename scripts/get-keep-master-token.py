#!/usr/bin/env python3
"""Prompt for a Google Keep master token without writing it to disk.

This helper exchanges a temporary accounts.google.com oauth_token cookie for a
Google master token. Do not paste either value into source files, logs,
screenshots, or chat.
"""

from __future__ import annotations

import getpass
import secrets
import sys
import webbrowser


EMBEDDED_SETUP_URL = "https://accounts.google.com/EmbeddedSetup"


def main() -> int:
    try:
        import gpsoauth
    except ImportError:
        print("Install dependency first: python -m pip install gkeepapi", file=sys.stderr)
        return 1

    email = input("Google email: ").strip()
    android_id = input("Android ID (blank to generate one): ").strip().lower()
    if not android_id:
        android_id = secrets.token_hex(8)

    print()
    print("A browser window should open to Google's embedded setup page.")
    print("Sign in there, then copy the accounts.google.com cookie named oauth_token.")
    print("The page may keep spinning after sign-in; that is expected.")
    print()
    print("In Chrome or Edge: F12 > Application > Cookies > https://accounts.google.com > oauth_token.")
    print("Paste only the cookie value below. It will be hidden while you type.")
    print()
    webbrowser.open(EMBEDDED_SETUP_URL)

    oauth_token = getpass.getpass("oauth_token cookie value: ").strip()
    result = gpsoauth.exchange_token(email, oauth_token, android_id)

    if "Token" not in result:
        reason = result.get("Error") or result.get("error") or "unknown error"
        print(f"Token exchange failed: {reason}", file=sys.stderr)
        return 1

    print()
    print("Copy these into the TRMNL private plugin instance fields only.")
    print("Do not commit them, paste them into chat, or save them in this repo.")
    print()
    print(f"Google Email: {email}")
    print(f"Android ID: {android_id}")
    print(f"Keep Master Token: {result['Token']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
