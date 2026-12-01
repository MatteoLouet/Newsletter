#!/bin/zsh
# Construit ~/Desktop/Newsletter.app (Electron) qui lance le serveur local dans sa propre fenêtre.
# Usage : ./build-app.sh
set -euo pipefail

HERE="${0:A:h}"
NAME="Newsletter"
ID="com.matteolouet.newsletter"
DEST="$HOME/Desktop/$NAME.app"
SRC="$HERE/node_modules/electron/dist/Electron.app"

[[ -d "$SRC" ]] || (cd "$HERE" && npm install --no-audit --no-fund)

# Icône
python3 "$HERE/make-icon.py" "$HERE/icon.icns"

STAGE="$(mktemp -d)/$NAME.app"
cp -R "$SRC" "$STAGE"
C="$STAGE/Contents"
PB=/usr/libexec/PlistBuddy

# Exécutable principal + Info.plist
mv "$C/MacOS/Electron" "$C/MacOS/$NAME"
$PB -c "Set :CFBundleExecutable $NAME" \
    -c "Set :CFBundleName $NAME" \
    -c "Set :CFBundleIdentifier $ID" \
    -c "Set :CFBundleIconFile icon.icns" "$C/Info.plist"
$PB -c "Add :CFBundleDisplayName string $NAME" "$C/Info.plist" 2>/dev/null || $PB -c "Set :CFBundleDisplayName $NAME" "$C/Info.plist"
for key in CFBundleShortVersionString CFBundleVersion; do
  $PB -c "Set :$key 1.0.0" "$C/Info.plist" 2>/dev/null || $PB -c "Add :$key string 1.0.0" "$C/Info.plist"
done
$PB -c "Add :CFBundleDevelopmentRegion string fr" "$C/Info.plist" 2>/dev/null || true

# Helpers Electron : « Electron Helper (GPU).app » → « Newsletter Helper (GPU).app »…
for h in "$C/Frameworks/Electron Helper"*.app; do
  base="${h:t:r}"                       # Electron Helper (GPU)
  new="${base/Electron/$NAME}"          # Newsletter Helper (GPU)
  suffix="${base#Electron Helper}"      # " (GPU)" ou ""
  mv "$h/Contents/MacOS/$base" "$h/Contents/MacOS/$new"
  for key in CFBundleExecutable CFBundleName CFBundleDisplayName; do
    $PB -c "Set :$key $new" "$h/Contents/Info.plist" 2>/dev/null || $PB -c "Add :$key string $new" "$h/Contents/Info.plist"
  done
  hid="$ID.helper"
  case "$suffix" in
    " (GPU)") hid="$ID.helper.GPU" ;;
    " (Renderer)") hid="$ID.helper.renderer" ;;
    " (Plugin)") hid="$ID.helper.plugin" ;;
  esac
  $PB -c "Set :CFBundleIdentifier $hid" "$h/Contents/Info.plist"
  mv "$h" "$C/Frameworks/$new.app"
done

# Code de l'app + icône
rm -f "$C/Resources/default_app.asar" "$C/Resources/electron.icns"
mkdir -p "$C/Resources/app"
cp "$HERE/main.mjs" "$C/Resources/app/main.mjs"
# Chemin du projet (le code du serveur et l'interface sont lus directement depuis ce dossier)
printf '{ "projectDir": "%s" }\n' "${HERE:h}" > "$C/Resources/app/config.json"
cat > "$C/Resources/app/package.json" <<EOF
{ "name": "newsletter", "productName": "$NAME", "version": "1.0.0", "type": "module", "main": "main.mjs" }
EOF
cp "$HERE/icon.icns" "$C/Resources/icon.icns"

# Signature locale (ad hoc), indispensable sur Apple Silicon après modification du bundle
xattr -cr "$STAGE"
codesign --force --deep --sign - "$STAGE"

rm -rf "$DEST"
mv "$STAGE" "$DEST"
touch "$DEST"
echo "App créée : $DEST"
