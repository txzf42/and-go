#!/bin/bash
set -eu
cd "$(dirname "$0")"
APP="build/AND-Go.app/Contents"
mkdir -p "$APP/MacOS" "$APP/Resources" build/cache
if [ "${1:-}" != ui ]; then
swiftc -swift-version 5 -module-cache-path build/cache -target arm64-apple-macosx14.0 desktop/main.swift -o "$APP/MacOS/AND-Go"
cp desktop/Info.plist "$APP"
fi
npm run build
node desktop/notices.mjs
rsync -a --delete dist/ "$APP/Resources/studio/"
if test -e desktop/AppIcon.icns; then cp desktop/AppIcon.icns "$APP/Resources"; fi
codesign -fs - --timestamp=none "build/AND-Go.app"
