#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=build/Snipurr.app/Contents
mkdir -p "$out/MacOS" "$out/Resources/Web" build/Snipurr.iconset
cp Mac/Info.plist "$out/"
cp Web/* "$out/Resources/Web/"
plutil -lint "$out/Info.plist"
for s in 16 32 128 256 512; do
  sips -z "$s" "$s" Art/icon.png --out "build/Snipurr.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z "$((s*2))" "$((s*2))" Art/icon.png --out "build/Snipurr.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns build/Snipurr.iconset -o "$out/Resources/Snipurr.icns"
for cpu in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O -target "$cpu-apple-macosx13.0" Mac/*.swift -o "build/snipurr-$cpu"
done
xcrun lipo -create build/snipurr-arm64 build/snipurr-x86_64 -output "$out/MacOS/Snipurr"
codesign --force --sign - --timestamp=none build/Snipurr.app
codesign --verify --strict build/Snipurr.app
xcrun lipo -info "$out/MacOS/Snipurr"
echo "Built build/Snipurr.app"
