#!/bin/zsh
# Builds the desktop app, signs it with this Mac's own "Lydie Local Signing" certificate and puts
# it in /Applications, replacing the running copy.
#
# Why sign: macOS lets an app read its keychain items ("Lydie Safe Storage") by its signature. An
# ad-hoc signed build gets a new signature each time, so every rebuild asked for the keychain
# password again. Signed with the same certificate, every build is the same app to macOS, and one
# "Always Allow" lasts.
#
# The certificate is self-signed and lives only in the login keychain (made once, see
# `security find-identity -p codesigning`). Without it the app is installed ad-hoc signed, as before.
set -euo pipefail

IDENTITY="Lydie Local Signing"
ROOT="${0:A:h:h}"
APP="$ROOT/apps/desktop/dist/mac-arm64/Lydie.app"
export PATH="$HOME/.bun/bin:$PATH"

cd "$ROOT/apps/desktop"
CSC_IDENTITY_AUTO_DISCOVERY=false bun run dist:mac

if security find-identity -p codesigning | grep -q "\"$IDENTITY\""; then
  # Inside out with --deep: frameworks, helpers, then the app. Each keeps its own entitlements
  # (Electron's JIT and library rules); the requirement is made anew from the certificate.
  codesign --force --deep --sign "$IDENTITY" --preserve-metadata=entitlements "$APP"
  codesign --verify --deep "$APP"
  echo "Signed with $IDENTITY"
else
  echo "No \"$IDENTITY\" certificate: installing the ad-hoc signed build" >&2
fi

osascript -e 'tell application "Lydie" to quit' 2>/dev/null || true
for _ in {1..20}; do pgrep -x Lydie >/dev/null || break; sleep 0.5; done
rm -rf /Applications/Lydie.app
cp -R "$APP" /Applications/
open /Applications/Lydie.app
echo "Installed /Applications/Lydie.app"
echo "Heads-up: macOS will ask once for your keychain password for \"Lydie Safe Storage\"."
echo "Enter your Mac password and choose Always Allow. It will not ask again until the next rebuild."
