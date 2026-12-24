#!/bin/bash
# Pustí emulátor Androidu, nainstaluje kontrolní sestavení, dělá snímky a uloží, co appka hlásí.
APK=$1; OUT=$2; APP=cz.treninkovaapka.app
IMAGE="system-images;android-35;google_apis;x86_64"
exec > >(tee "$OUT/android-beh.txt") 2>&1
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
snap() { adb exec-out screencap -p > "$OUT/android-$1.png"; }

ls -la /dev/kvm; nproc; free -m | head -2
yes 2>/dev/null | sdkmanager --install emulator platform-tools "$IMAGE" > /tmp/sdk.txt 2>&1; avdmanager list target -c | tail -2
echo no | avdmanager create avd --force -n t -k "$IMAGE" -d pixel_7 | tail -c 200
ls "$ANDROID_AVD_HOME"
emulator -version | head -1
nohup emulator -avd t -no-window -gpu swiftshader_indirect -noaudio -no-boot-anim -no-snapshot -no-metrics > /tmp/emulator.txt 2>&1 &
ok=
for i in $(seq 1 100); do
  [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && { ok=1; echo "Emulátor běží po $((i * 5)) s"; break; }
  sleep 5
done
tail -40 /tmp/emulator.txt > "$OUT/android-emulator.txt"
[ -n "$ok" ] || { adb devices; echo "Emulátor nenaběhl"; exit 1; }
sleep 8

adb install -r "$APK"
adb install -r "$3"
for p in READ_EXERCISE READ_HEART_RATE READ_DISTANCE READ_ACTIVE_CALORIES_BURNED READ_TOTAL_CALORIES_BURNED READ_VO2_MAX READ_HEALTH_DATA_HISTORY WRITE_EXERCISE WRITE_HEART_RATE WRITE_DISTANCE; do adb shell pm grant $APP android.permission.health.$p; done
adb shell am instrument -w $APP.test/androidx.test.runner.AndroidJUnitRunner | tail -8
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS
adb shell appops set $APP SCHEDULE_EXACT_ALARM allow
adb shell dumpsys package com.google.android.webview | grep -m1 versionName
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
last=
for i in $(seq -w 1 60); do
  snap "$i"; now=$(md5sum < "$OUT/android-$i.png"); [ "$now" = "$last" ] && rm "$OUT/android-$i.png"; last=$now
  adb shell run-as $APP cat files/kontrola.txt 2>/dev/null | grep -q '^konec' && break
  sleep 1
done
adb shell input keyevent KEYCODE_HOME
sleep 26
adb shell cmd statusbar expand-notifications; sleep 2; snap upozorneni
adb shell dumpsys notification --noredact | grep -A 60 "pkg=$APP" | grep -E "android.title|android.text|mChannel|channel=" | head -5 | tee "$OUT/android-upozorneni.txt"
adb logcat -d > /tmp/logcat.txt
adb shell run-as $APP cat files/kontrola.txt | tr -d '\r' | tee "$OUT/android-kontrola.txt"
grep -E "FATAL|AndroidRuntime|chromium.*(ERROR|Uncaught)|Capacitor.*(Error|error)" /tmp/logcat.txt | head -60 > "$OUT/android-chyby.txt"
ok=$(grep -c '^konec' "$OUT/android-kontrola.txt")

# Ostré sestavení, přesně ten soubor, který půjde do telefonu: projít ho klepáním jako člověk
adb shell cmd statusbar collapse; adb uninstall $APP > /dev/null
adb install "$4" && adb logcat -c && adb shell am start -W -n $APP/.MainActivity
python3 "$(dirname "$0")/klepat.py" "$OUT" 2>&1 | tee "$OUT/android-ostra.txt"
adb logcat -d | grep -E "FATAL|AndroidRuntime" -A 12 | head -60 > "$OUT/android-ostra-chyby.txt"
[ "$ok" = 1 ] && grep -q '^konec' "$OUT/android-ostra.txt"
