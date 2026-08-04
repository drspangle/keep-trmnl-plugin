#!/usr/bin/env python3
"""Prompt for a Google Keep master token without writing it to disk.

This helper uses gkeepapi only to perform the local token exchange. Do not
paste the resulting token into source files, logs, screenshots, or chat.
"""

from __future__ import annotations

import getpass
import secrets
import sys


def main() -> int:
    try:
        import gkeepapi
    except ImportError:
        print("Install dependency first: python -m pip install gkeepapi", file=sys.stderr)
        return 1

    email = input("Google email: ").strip()
    android_id = input("Android ID (blank to generate one): ").strip().lower()
    if not android_id:
        android_id = secrets.token_hex(8)

    print()
    print("Enter a Google App Password for this local exchange.")
    print("Do not use your normal Google password.")
    password = getpass.getpass("Google App Password: ")

    keep = gkeepapi.Keep()
    keep.login(email, password, sync=False, device_id=android_id)

    print()
    print("Copy these into the TRMNL private plugin instance fields only.")
    print("Do not commit them, paste them into chat, or save them in this repo.")
    print()
    print(f"Google Email: {email}")
    print(f"Android ID: {android_id}")
    print(f"Keep Master Token: {keep.getMasterToken()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
