#!/bin/sh
# Packs the built page for the platform's image: start/ is what it hands out,
# notices/ the licenses of everything in it. The same input gives the same
# file. Run after `npm run build`.
set -eu
rm -rf pack && mkdir -p pack/notices/start
cp -r dist pack/start
cp LICENSE pack/notices/start/
{ npm ls --omit=dev --all --parseable | tail -n +2; echo "$PWD/node_modules/simple-icons"; } | sort -u | while read -r dir; do
  to="pack/notices/start/${dir#"$PWD"/node_modules/}"
  # Only the typeface the page loads.
  case "$to" in */@fontsource-variable/plus-jakarta-sans) ;; */@fontsource-variable/*) continue ;; esac
  mkdir -p "$to"
  find "$dir" -maxdepth 1 -type f \( -iname 'LICEN[CS]E*' -o -iname 'COPYING*' -o -iname 'NOTICE*' \) -exec cp {} "$to/" \;
  [ -n "$(ls "$to")" ] || cp "$dir/package.json" "$to/"
done
cp src/ds/logos/README.md pack/notices/start/logos.md
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime=@0 -cf - -C pack start notices | gzip -n9 > start.tar.gz
sha256sum start.tar.gz
