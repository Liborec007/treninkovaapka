#!/bin/bash
# krok.sh <název> <příkaz…>: spustí příkaz a výsledek připíše do vystup/prubeh.txt, při chybě i s koncem výpisu
OUT="$GITHUB_WORKSPACE/vystup"; mkdir -p "$OUT"
name=$1; shift
log=$(mktemp); start=$SECONDS
"$@" > "$log" 2>&1; code=$?
echo "$name: $([ $code = 0 ] && echo ok || echo "chyba $code"), $((SECONDS - start)) s" | tee -a "$OUT/prubeh.txt"
if [ $code != 0 ]; then
  { grep -E "(^e: |error:|ERR!|FAILURE|What went wrong|FAILED)" -A 4 "$log" | head -80; echo "--- konec výpisu"; tail -60 "$log"; } | tee "$OUT/chyba.txt"
fi
exit $code
