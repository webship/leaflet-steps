#!/usr/bin/env bash
# Builds the app the suite runs against: the test app of this pack (site/: two
# pages with maps, markers, popups, tooltips, a layers control and GeoJSON
# shapes) on a pinned release of the map library, served by the pack's small
# server with tiles it draws itself. No tile server, no map data from the
# network.
#
# By default in a DDEV project of type generic (no database container), Node.js
# 24 in the web container: the server (site/serve.mjs, node:http only) runs as
# a daemon of the web container at https://<PROJECT_NAME>.ddev.site. SERVE=host
# does the same with the Node.js of this machine, on http://127.0.0.1:<PORT>,
# with no container at all.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME     the DDEV project name                                (default leafletsteps)
#   SITE_DIR         the project folder                                   (default a new temporary folder)
#   LEAFLET_VERSION  the release of the map library                       (default 1.9.4)
#   SERVE            ddev, or host: Node.js on this machine               (default ddev)
#   PORT             the port on this machine when SERVE=host             (default 6171)
#   MEMORY_LIMIT     the memory cap of the web container                  (default 1g)
#   START_LOCK       a lock file held (flock) while the project starts, on a machine where other
#                    builds start projects too                          (default none)
#   COUNTS_ONLY      1: build nothing; print what the app holds (its files and its server's answer), to compare runs
#
# The app has no accounts and no database, and keeps nothing: every page
# starts from the same view when it loads. No hosted service, no account at
# any vendor.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-leafletsteps}"
LEAFLET_VERSION="${LEAFLET_VERSION:-1.9.4}"
SERVE="${SERVE:-ddev}"
PORT="${PORT:-6171}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

case "$SERVE" in ddev|host) ;; *) echo "SERVE is ddev or host, not $SERVE." >&2; exit 1 ;; esac
if [ "$SERVE" = host ]; then
  SITE_URL="http://127.0.0.1:${PORT}"
  HEALTH_URL="$SITE_URL/api/health"
else
  SITE_URL="https://${PROJECT_NAME}.ddev.site"
  HEALTH_URL="http://127.0.0.1:6171/api/health"
fi

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command where the app runs: in the web container (stdin closed: an open
# stdin pipe keeps some tools waiting), or here.
run() {
  if [ "$SERVE" = host ]; then
    (cd "$SITE_DIR" && bash -c "$1") </dev/null
  else
    ddev exec "cd /var/www/html && $1" </dev/null
  fi
}

# Wait until the app's server answers.
wait_for_app() {
  local attempt
  for attempt in $(seq 1 120); do
    if run "curl -fsS -o /dev/null $HEALTH_URL" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The app did not answer at $HEALTH_URL." >&2
  if [ "$SERVE" = host ]; then tail -40 "$SITE_DIR/app.log" >&2 || true; else ddev logs -s web --tail 40 </dev/null >&2 || true; fi
  return 1
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  # What a run could change: the files the app serves (their names and sizes) and the server's own answer.
  run "find public node_modules/leaflet/dist -type f -printf '%p %s\n' | sort; curl -fsS $HEALTH_URL; echo"
  exit 0
fi

# The app: the test app of this pack, with the map library pinned to one release.
tar -C "$REPO_DIR/site" --exclude=./node_modules --exclude=./app.log --exclude=./app.pid -cf - . | tar -xf -
rm -rf node_modules
node -e '
  const fs = require("fs");
  const v = process.argv[1];
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  if (pkg.dependencies.leaflet !== v) {
    pkg.dependencies.leaflet = v;
    fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
  }
' "$LEAFLET_VERSION"

if [ "$SERVE" = ddev ]; then
  # A project of this name somewhere else is somebody else's: never touch it.
  if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
    EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
    if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
      echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
      exit 1
    fi
  fi
  # A generic project with no database container: the router sends ports 80
  # and 443 of the project's address to the app's server on port 6171.
  ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
    --nodejs-version=24 --omit-containers=db </dev/null
  cat > .ddev/app-serve.sh <<'SERVE_EOF'
#!/usr/bin/env bash
# Serves the app on port 6171 with the pack's server. It waits for the map library rather than fail.
cd /var/www/html && [ -f node_modules/leaflet/dist/leaflet.js ] || { sleep 5; exit 1; }
export PORT=6171 HOST=0.0.0.0 ROOT=/var/www/html
exec node serve.mjs
SERVE_EOF
  chmod +x .ddev/app-serve.sh
  cat > .ddev/config.leaflet.yaml <<'CONFIG_EOF'
# The map demo app in this project. The web container serves no files of its
# own: the router sends ports 80 and 443 of the project's address to the app's
# server on port 6171, which the web container runs as a daemon.
web_extra_exposed_ports:
  - name: app
    container_port: 6171
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: app
    command: "bash /var/www/html/.ddev/app-serve.sh"
    directory: /var/www/html
CONFIG_EOF
  # A memory cap, so a build on a shared machine never takes more than its share.
  cat > .ddev/docker-compose.memory.yaml <<MEMORY_EOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
MEMORY_EOF
  if [ -n "${START_LOCK:-}" ]; then
    flock -x "$START_LOCK" ddev start -y </dev/null
  else
    ddev start -y </dev/null
  fi
fi

run "npm install --no-audit --no-fund"

if [ "$SERVE" = ddev ]; then
  ddev exec "supervisorctl restart webextradaemons:app >/dev/null 2>&1; true" </dev/null
else
  # Node.js on this machine: the server runs on after this script, its process id in app.pid.
  if [ -f app.pid ] && kill -0 "$(cat app.pid)" 2>/dev/null; then kill "$(cat app.pid)"; fi
  PORT="$PORT" HOST=127.0.0.1 ROOT="$SITE_DIR" nohup node serve.mjs > app.log 2>&1 </dev/null &
  echo $! > app.pid
fi
wait_for_app

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the test app on the map library ${LEAFLET_VERSION} at $SITE_URL"
