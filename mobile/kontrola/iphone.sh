#!/bin/bash
# Spustí kontrolní sestavení v simulátoru iPhonu, dělá snímky a uloží, co appka hlásí.
APP=$1; OUT=$2; ID=cz.treninkovaapka.app
UDID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
r=sorted((k for k in d if 'iOS' in k and any(x['name'].startswith('iPhone') for x in d[k])), key=lambda k:[int(n) for n in k.split('iOS-')[1].split('-')])[-1]
print(next(x['udid'] for x in d[r] if x['name'].startswith('iPhone')))")
xcrun simctl list devices available | grep "$UDID" | tee "$OUT/iphone-simulator.txt"
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b > /dev/null
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 || true
xcrun simctl install "$UDID" "$APP"
xcrun simctl launch --console-pty --terminate-running-process "$UDID" $ID > /tmp/iphone.txt 2>&1 &
for i in $(seq -w 1 30); do xcrun simctl io "$UDID" screenshot "$OUT/iphone-$i.png" > /dev/null 2>&1; grep -q "SELFTEST konec" /tmp/iphone.txt && break; sleep 1; done
grep -oE "SELFTEST .*" /tmp/iphone.txt | tr -d '\r' | awk '!x[$0]++' | tee "$OUT/iphone-kontrola.txt"
tail -200 /tmp/iphone.txt > "$OUT/iphone-log.txt"
grep -q "SELFTEST konec" "$OUT/iphone-kontrola.txt"
