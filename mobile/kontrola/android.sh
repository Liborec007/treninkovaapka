#!/bin/bash
# Nainstaluje kontrolní sestavení do běžícího emulátoru, dělá snímky a uloží, co appka hlásí.
APK=$1; OUT=$2; APP=cz.treninkovaapka.app
snap() { adb exec-out screencap -p > "$OUT/android-$1.png"; }
adb install -r "$APK"
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
adb shell appops set $APP SCHEDULE_EXACT_ALARM allow
adb shell settings put secure show_ime_with_hard_keyboard 0
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
for i in $(seq -w 1 24); do snap "$i"; adb logcat -d | grep -q "SELFTEST konec" && break; sleep 1; done
adb shell input keyevent KEYCODE_HOME
sleep 26
adb shell cmd statusbar expand-notifications; sleep 2; snap upozorneni
adb shell dumpsys notification --noredact | grep -A 40 "pkg=$APP" | grep -E "android.title|android.text|channel" | head -5 | tee "$OUT/android-upozorneni.txt"
adb logcat -d > /tmp/logcat.txt
grep -oE "SELFTEST [^\"]*" /tmp/logcat.txt | sed 's/ -- .*//' | awk '!x[$0]++' | tee "$OUT/android-kontrola.txt"
grep -E "FATAL|AndroidRuntime|chromium.*(ERROR|Uncaught)|Capacitor.*Error" /tmp/logcat.txt | head -40 > "$OUT/android-chyby.txt"
grep -q "SELFTEST konec" "$OUT/android-kontrola.txt"
