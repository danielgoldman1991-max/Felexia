#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

CI=1 EXPO_NO_TELEMETRY=1 npx expo start --port 8081 --offline > /tmp/metro.log 2>&1 &
echo $! > /tmp/metro.pid

ready=0
for _ in $(seq 1 40); do
  if curl -sf http://127.0.0.1:8081/status | grep -q packager-status:running; then
    ready=1
    break
  fi
  sleep 2
done

if [ "$ready" -ne 1 ]; then
  echo "Metro did not start"
  cat /tmp/metro.log || true
  exit 1
fi

curl -sf http://127.0.0.1:8081/status
echo
adb reverse tcp:8081 tcp:8081
adb install -r android/app/build/outputs/apk/debug/app-debug.apk

export PATH="${PATH}:${HOME}/.maestro/bin"
set +e
maestro test .maestro/smoke.yaml
status=$?
set -e

if [ "$status" -ne 0 ]; then
  adb logcat -d -t 250 || true
  adb shell uiautomator dump /sdcard/ui.xml || true
  adb shell cat /sdcard/ui.xml || true
  tail -n 80 /tmp/metro.log || true
fi

kill "$(cat /tmp/metro.pid)" || true
exit "$status"
