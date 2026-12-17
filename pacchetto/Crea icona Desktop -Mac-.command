#!/bin/bash
# JacopsPT - crea l'icona sul Desktop (Mac)
DIR="$(cd "$(dirname "$0")" && pwd)/app"
APP="$HOME/Desktop/JacopsPT.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
printf '#!/bin/bash\nopen "%s/JacopsPT.html"\n' "$DIR" > "$APP/Contents/MacOS/JacopsPT"
chmod +x "$APP/Contents/MacOS/JacopsPT"
ICONSET="$(mktemp -d)/jpt.iconset"; mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do sips -z $s $s "$DIR/jacopspt-icon.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null; done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/icon.icns"
cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>JacopsPT</string>
<key>CFBundleExecutable</key><string>JacopsPT</string>
<key>CFBundleIconFile</key><string>icon</string>
<key>CFBundleIdentifier</key><string>it.jacopspt.app</string>
<key>CFBundlePackageType</key><string>APPL</string>
</dict></plist>
EOF
touch "$APP"
echo "Icona JacopsPT creata sul Desktop."
