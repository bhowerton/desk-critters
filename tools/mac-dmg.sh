#!/bin/bash
# Package only the staged universal build. Local runs never need credentials.
set -euo pipefail

case "${1:-}" in
  --signed) signed=true ;;
  --local) signed=false ;;
  *) echo 'Specify --local or --signed' >&2; exit 2 ;;
esac
out="${DESK_CRITTERS_OUTPUT:-release}"
app="$out/Desk Critters-darwin-universal/Desk Critters.app"
image="$out/Desk-Critters-mac.dmg"
archive="$out/Desk-Critters-mac.zip"
for binary in "$app/Contents/MacOS/Desk Critters" "$app/Contents/Resources/"critter-{window,install}; do
  archs=$(lipo -archs "$binary")
  [[ " $archs " == *" arm64 "* && " $archs " == *" x86_64 "* ]] || {
    echo "Expected a universal binary at $binary, found $archs" >&2
    exit 1
  }
done
codesign --verify --deep --strict "$app"

stage=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/desk-critters.XXXXXXXX")
keychain="$stage/release.keychain-db"
previous=()
cleanup() {
  if (( ${#previous[@]} )); then
    security list-keychains -d user -s "${previous[@]}" || true
  fi
  if [[ -f "$keychain" ]]; then
    security delete-keychain "$keychain" || true
  fi
  rm -rf "$stage"
}
trap cleanup EXIT

# Use a private build-only environment. No Finder control or GUI session
# is required on CI, and the layout tools never receive signing secrets.
mkdir "$stage/disk"
cp tools/dmg.json "$stage/disk/"
python=$(command -v python3)
clean=(env -i "HOME=$HOME" "PATH=$PATH" "TMPDIR=$stage" "LANG=en_US.UTF-8")
"${clean[@]}" "$python" -m pip install --disable-pip-version-check --no-input --only-binary=:all: \
  --require-hashes --target "$stage/layout" -r tools/dmg-requirements.txt
"${clean[@]}" swift tools/dmg-background.swift "$stage/disk"

notarize() {
  local result="$stage/submission.json"
  xcrun notarytool submit "$1" --key "$stage/AuthKey.p8" --key-id "$APPLE_API_KEY" \
    --issuer "$APPLE_API_ISSUER" --wait --timeout 25m --output-format json > "$result"
  jq '{id, status, message}' "$result"
  jq -e '.status == "Accepted"' "$result" > /dev/null
  xcrun stapler staple "$2"
  xcrun stapler validate "$2"
}

if "$signed"; then
  : "${APPLE_CERTIFICATE:?}" "${APPLE_CERTIFICATE_PASSWORD:?}"
  : "${APPLE_API_KEY:?}" "${APPLE_API_ISSUER:?}" "${APPLE_API_KEY_P8:?}"
  while IFS='"' read -r _ path _; do
    if [[ -n "$path" ]]; then previous+=("$path"); fi
  done < <(security list-keychains -d user)
  (( ${#previous[@]} )) || { echo 'Cannot determine the keychain search list' >&2; exit 1; }
  password=$(openssl rand -hex 32)
  security create-keychain -p "$password" "$keychain"
  security list-keychains -d user -s "$keychain" "${previous[@]}"
  security set-keychain-settings -lut 5400 "$keychain"
  security unlock-keychain -p "$password" "$keychain"
  printf '%s' "$APPLE_CERTIFICATE" | base64 --decode > "$stage/release.p12"
  security import "$stage/release.p12" -k "$keychain" -P "$APPLE_CERTIFICATE_PASSWORD" -T /usr/bin/codesign
  rm "$stage/release.p12"
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" > /dev/null
  unset APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD password
  identity=$(security find-identity -v -p codesigning "$keychain" | awk '/"Developer ID Application:/ {print $2}')
  [[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]] || { echo 'Expected one Developer ID Application identity' >&2; exit 1; }
  (
    unset APPLE_API_KEY_P8 APPLE_API_KEY APPLE_API_ISSUER
    node tools/sign-mac.js "$app" "$identity" "$keychain"
  )
  for target in "$app" "$app/Contents/Resources/"critter-{window,install}; do
    details=$(codesign -dv --verbose=4 "$target" 2>&1)
    grep -q '^Authority=Developer ID Application:' <<< "$details"
    grep -q '^Timestamp=' <<< "$details"
    grep -q 'flags=.*runtime' <<< "$details"
  done
  printf '%s' "$APPLE_API_KEY_P8" > "$stage/AuthKey.p8"
  unset APPLE_API_KEY_P8
  ditto -c -k --keepParent "$app" "$stage/app.zip"
  notarize "$stage/app.zip" "$app"
  spctl --assess --type execute --verbose=2 "$app"
  test "$("$app/Contents/Resources/critter-install" version "$(realpath "$app")")" = "$(node -p 'require("./desktop/package.json").version')"
fi

ditto "$app" "$stage/disk/Desk Critters.app"
(
  cd "$stage/disk"
  "${clean[@]}" PYTHONPATH="$stage/layout" "$python" -m dmgbuild -s dmg.json "Desk Critters" "$stage/installer.dmg"
)
if "$signed"; then
  codesign --force --timestamp --sign "$identity" --keychain "$keychain" "$stage/installer.dmg"
  notarize "$stage/installer.dmg" "$stage/installer.dmg"
  codesign --verify --strict "$stage/installer.dmg"
  spctl --assess --type open --context context:primary-signature --verbose=2 "$stage/installer.dmg"
fi
hdiutil verify "$stage/installer.dmg"
# Squirrel.Mac needs the exact .app, including its stapled ticket. The ZIP
# submitted to Apple earlier in this script predates stapling.
ditto -c -k --sequesterRsrc --keepParent "$app" "$stage/update.zip"
ditto -x -k "$stage/update.zip" "$stage/update"
codesign --verify --deep --strict "$stage/update/Desk Critters.app"
if "$signed"; then
  xcrun stapler validate "$stage/update/Desk Critters.app"
fi
mv -f "$stage/update.zip" "$archive"
mv -f "$stage/installer.dmg" "$image"
echo "$archive"
echo "$image"
