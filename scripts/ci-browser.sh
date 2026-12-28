#!/usr/bin/env bash
# Use Mesa on a virtual X display for WebGL tests on hosted Linux runners.
set -eu
export LIBGL_ALWAYS_SOFTWARE=1
export BROWSER_PATH="$RUNNER_TEMP/sagrada-chrome"
cat > "$BROWSER_PATH" <<'CHROME'
#!/usr/bin/env bash
args=()
for flag in "$@"; do
  case "$flag" in
    --headless|--headless=*) ;;
    *) args+=("$flag") ;;
  esac
done
exec /usr/bin/google-chrome --ozone-platform=x11 --use-gl=angle --use-angle=gl --ignore-gpu-blocklist "${args[@]}"
CHROME
chmod +x "$BROWSER_PATH"
exec xvfb-run -a -s "-screen 0 1920x1080x24" npm run "$1"
