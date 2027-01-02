#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ -z "$ROOT_DIR" ]]; then
  ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
fi
cd "$ROOT_DIR"

export PORT="${PORT:-3000}"
export HOST="${HOST:-0.0.0.0}"

# postAttachCommand may run again when a Codespace is reattached.
LOCK_FILE="${TMPDIR:-/tmp}/starmath-live-preview-${UID:-$(id -u)}.lock"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  printf '[live-preview] Une prévisualisation est déjà active dans ce Codespace ; aucun second serveur ne sera lancé.\n'
  exit 0
fi

if ! node --input-type=module -e '
  import net from "node:net";
  const server = net.createServer();
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE") process.exit(1);
    console.error(error);
    process.exit(2);
  });
  server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => {
    server.close(() => process.exit(0));
  });
'; then
  printf '[live-preview] Le port %s est déjà occupé ; aucun processus inconnu ne sera arrêté.\n' "$PORT" >&2
  exit 1
fi

if ! command -v setsid >/dev/null 2>&1; then
  printf '[live-preview] Erreur : setsid (util-linux) est requis pour arrêter proprement tout le groupe de processus.\n' >&2
  exit 1
fi

STATE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/starmath-live-preview.XXXXXX")"
RESTART_FILE="$STATE_DIR/restart-request"
SERVER_PID=""
WATCHER_PID=""

log() {
  printf '[live-preview] %s\n' "$*"
}

start_server() {
  if [[ -n "$SERVER_PID" ]] && kill -0 -- "-$SERVER_PID" 2>/dev/null; then
    return
  fi

  log "Démarrage du serveur : npm run dev (port ${PORT}, hôte ${HOST})."
  setsid npm run dev &
  SERVER_PID=$!
}

stop_server() {
  [[ -n "$SERVER_PID" ]] || return 0

  if kill -0 -- "-$SERVER_PID" 2>/dev/null; then
    log "Arrêt de l'ancien serveur et de tout son groupe de processus..."
    kill -TERM -- "-$SERVER_PID" 2>/dev/null || true
    for _ in {1..30}; do
      kill -0 -- "-$SERVER_PID" 2>/dev/null || break
      sleep 0.2
    done
    kill -KILL -- "-$SERVER_PID" 2>/dev/null || true
  else
    kill -TERM "$SERVER_PID" 2>/dev/null || true
  fi

  wait "$SERVER_PID" 2>/dev/null || true
  SERVER_PID=""
}

watch_updates() {
  log "Surveillance Git activée : vérification toutes les 15 secondes (fast-forward uniquement)."

  while :; do
    sleep 15

    # The watcher is separate from the server; network delays do not interrupt the preview.
    if ! git diff --quiet -- || ! git diff --cached --quiet --; then
      log "Pull ignoré : des fichiers suivis contiennent des modifications locales. Commit ou stash-les avant la synchronisation."
      continue
    fi

    before="$(git rev-parse HEAD 2>/dev/null)" || {
      log "Pull ignoré : impossible de lire HEAD."
      continue
    }

    pull_ok=0
    if GIT_TERMINAL_PROMPT=0 timeout 12s git pull --ff-only --quiet; then
      pull_ok=1
    fi

    if [[ "$pull_ok" -ne 1 ]]; then
      log "Pull ignoré : git pull --ff-only n'a pas abouti (réseau, divergence, conflit ou fichier local non suivi). Le serveur actuel reste actif."
      continue
    fi

    after="$(git rev-parse HEAD 2>/dev/null)" || continue
    if [[ "$before" == "$after" ]]; then
      continue
    fi

    needs_install=0
    if ! git diff --quiet "$before" "$after" -- package.json package-lock.json; then
      needs_install=1
    fi

    printf '%s %s\n' "$after" "$needs_install" > "$RESTART_FILE.tmp"
    mv "$RESTART_FILE.tmp" "$RESTART_FILE"
    log "Nouveau commit récupéré (${after:0:9}). Redémarrage demandé."

    # Do not pull again while the main process restarts the app or installs dependencies.
    while [[ -f "$RESTART_FILE" ]]; do
      sleep 1
    done
  done
}

cleanup() {
  trap - EXIT INT TERM
  if [[ -n "$WATCHER_PID" ]]; then
    kill "$WATCHER_PID" 2>/dev/null || true
    wait "$WATCHER_PID" 2>/dev/null || true
  fi
  stop_server
  rm -rf "$STATE_DIR"
  log "Prévisualisation arrêtée proprement."
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start_server
watch_updates &
WATCHER_PID=$!

while :; do
  if [[ -f "$RESTART_FILE" ]]; then
    read -r new_commit needs_install < "$RESTART_FILE" || true
    stop_server

    if [[ "${needs_install:-0}" == "1" ]]; then
      log "package.json ou package-lock.json a changé ; réinstallation des dépendances..."
      if ! npm ci; then
        log "npm ci a échoué ; tentative de repli avec npm install."
        npm install || log "Attention : npm install a également échoué ; le serveur sera quand même relancé."
      fi
    fi

    start_server
    rm -f "$RESTART_FILE"
    log "Prévisualisation relancée sur le commit ${new_commit:0:9}."
  fi

  sleep 0.5
done
