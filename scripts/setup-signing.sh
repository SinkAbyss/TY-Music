#!/usr/bin/env bash
# Run on the maintainer's trusted machine, outside any CI job.
set -euo pipefail
umask 077
repo=SinkAbyss/TY-Music
for bin in gh keytool openssl; do command -v "$bin" >/dev/null; done
[[ "$(gh api user --jq .login)" == "SinkAbyss" ]] || { echo 'Sign in to gh as SinkAbyss.' >&2; exit 1; }
existing=$(gh secret list -R "$repo" --json name --jq '.[].name')
vars=$(gh variable list -R "$repo" --json name --jq '.[].name')
if grep -Eq '^TY_(KEYSTORE_BASE64|KEYSTORE_PASSWORD|CERT_SHA256)$' <<< "$existing
$vars"; then
  echo 'Signing configuration already exists. Refusing to rotate the key.' >&2
  exit 1
fi
dir="$HOME/.ty-music-signing"
mkdir -m 700 "$dir" || { echo 'Keep the existing backup. Never overwrite a release key.' >&2; exit 1; }
key="$dir/ty.p12"
openssl rand -hex 32 > "$dir/password"
keytool -genkeypair -alias ty-music -keyalg RSA -keysize 3072 -storetype PKCS12 \
  -validity 10950 -keystore "$key" -storepass:file "$dir/password" -dname 'CN=TY Music'
keytool -exportcert -alias ty-music -keystore "$key" -storepass:file "$dir/password" |
  openssl dgst -sha256 -r | awk '{print $1}' > "$dir/sha256"
echo "Keep a secure offline backup of $dir before releasing."
openssl base64 -A -in "$key" | gh secret set TY_KEYSTORE_BASE64 -R "$repo"
tr -d '\r\n' < "$dir/password" | gh secret set TY_KEYSTORE_PASSWORD -R "$repo"
gh variable set TY_CERT_SHA256 -R "$repo" --body "$(cat "$dir/sha256")"
echo 'Certificate SHA-256:'
cat "$dir/sha256"
