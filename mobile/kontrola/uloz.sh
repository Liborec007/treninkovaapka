#!/bin/bash
# Uloží výsledek jedné platformy do větve mobil-android nebo mobil-iphone, ať jedna nečeká na druhou.
set -e
git switch --orphan "mobil-$1"
cp -r /tmp/vystup/. . 2>/dev/null || true
printf 'commit %s\n%s\n' "$GITHUB_SHA" "$2" > stav.txt
git add -A
git -c user.name=appky -c user.email=appky@users.noreply.github.com commit -qm "Výstup z ${GITHUB_SHA::7}"
git push -f origin "mobil-$1"
