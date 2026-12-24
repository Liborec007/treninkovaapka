#!/bin/bash
# Spustí kontrolní sestavení v simulátoru iPhonu, dělá snímky a uloží, co appka hlásí.
APP=$1; OUT=$2; ID=cz.treninkovaapka.app
exec > >(tee "$OUT/iphone-beh.txt") 2>&1
UDID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
r=sorted((k for k in d if 'iOS' in k and any(x['name'].startswith('iPhone') for x in d[k])), key=lambda k:[int(n) for n in k.split('iOS-')[1].split('-')])[-1]
print(next(x['udid'] for x in d[r] if x['name'].startswith('iPhone')))")
xcrun simctl list devices available | grep "$UDID"
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b | tail -1
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100
xcrun simctl install "$UDID" "$APP"
DATA=$(xcrun simctl get_app_container "$UDID" $ID data)
date
# První spuštění v simulátoru trvá i minuty, snímky proto běží souběžně
SIMCTL_CHILD_OS_ACTIVITY_DT_MODE=enable xcrun simctl launch --stdout=/tmp/ip-out.txt --stderr=/tmp/ip-err.txt "$UDID" $ID -AppleLanguages "(cs)" -AppleLocale cs_CZ &
last=
for i in $(seq -w 1 400); do
  f="$OUT/iphone-$i.png"
  xcrun simctl io "$UDID" screenshot /tmp/s.png > /dev/null 2>&1; now=$(md5 -q /tmp/s.png)
  [ "$now" != "$last" ] && sips -Z 1400 /tmp/s.png --out "$f" > /dev/null; last=$now
  grep -q '^konec' "$DATA/Documents/kontrola.txt" 2>/dev/null && break
  sleep 0.5
done
date
xcrun simctl spawn "$UDID" log show --last 6m --style compact --predicate 'process == "App"' > /tmp/ip-log.txt 2>&1
cat "$DATA/Documents/kontrola.txt" | tee "$OUT/iphone-kontrola.txt"
(cat /tmp/ip-out.txt /tmp/ip-err.txt; echo ----; tail -150 /tmp/ip-log.txt) 2>/dev/null | cut -c1-300 | tail -300 > "$OUT/iphone-log.txt"
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i app | tail -3
grep -q '^konec' "$OUT/iphone-kontrola.txt"
