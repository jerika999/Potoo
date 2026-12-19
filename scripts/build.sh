#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=build/Potoo.app/Contents
mkdir -p "$out/MacOS" "$out/Resources/Web" build/Potoo.iconset
cp Mac/Info.plist "$out/"
cp Web/* "$out/Resources/Web/"
plutil -lint "$out/Info.plist"
for s in 16 32 128 256 512; do
  sips -z "$s" "$s" Art/icon.png --out "build/Potoo.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z "$((s*2))" "$((s*2))" Art/icon.png --out "build/Potoo.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns build/Potoo.iconset -o "$out/Resources/Potoo.icns"
for cpu in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O -target "$cpu-apple-macosx13.0" Mac/*.swift -o "build/potoo-$cpu"
done
xcrun lipo -create build/potoo-arm64 build/potoo-x86_64 -output "$out/MacOS/Potoo"
codesign --force --sign - --timestamp=none build/Potoo.app
codesign --verify --strict build/Potoo.app
xcrun lipo -info "$out/MacOS/Potoo"
echo "Built build/Potoo.app"
