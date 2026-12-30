#!/bin/sh
# Check the release by default. Use --update to replace both app binaries.
set -eu
cd "$(dirname "$0")"
case "${1:-}" in ""|--update) ;; *) echo 'Usage: ./build.sh [--update]' >&2; exit 2 ;; esac
version=$(sed -n 's/^version: "\([0-9][0-9.]*\)"$/\1/p' mcp_ha_blood/config.yaml)
test -n "$version"
grep -Fxq "    version: \"$version\"" package.blood
grep -Fxq "const SERVER_VERSION: str = \"$version\"" src/version.blood
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
trap 'exit 130' INT TERM
docker buildx build --platform linux/amd64,linux/arm64 -f Dockerfile.build \
    --target binaries --output "type=local,dest=$tmp" .
for arch in arm64 amd64; do
    case "$arch" in arm64) target=aarch64 ;; amd64) target=x86_64 ;; esac
    src="$tmp/linux_$arch/server"
    dest="mcp_ha_blood/server-$target"
    test -x "$src"
    if [ "${1:-}" = --update ]; then
        cp "$src" "$dest"
        chmod 755 "$dest"
    else
        cmp "$src" "$dest"
    fi
    echo "OK $dest"
done
