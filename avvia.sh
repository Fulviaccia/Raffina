#!/usr/bin/env bash
# Avvia il server locale del Calcolatore di raffinazione e apre il browser.
# Usato dall'icona sul desktop; si può lanciare anche da terminale con ./avvia.sh

set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
URL="http://127.0.0.1:5173"
PORT=5173
LOG="$DIR/.vite-dev.log"
OPEN_BROWSER_BIN="${OPEN_BROWSER_BIN:-xdg-open}"

# Le icone del desktop non sempre ereditano il PATH della shell.
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

notify() {
  if command -v notify-send >/dev/null 2>&1; then
    notify-send "Calcolatore di raffinazione" "$1" >/dev/null 2>&1 || true
  fi
}

# Considera pronto solo il nostro server (non un altro programma sulla porta 5173).
server_ready() {
  curl -fsS --max-time 1 "$URL/" 2>/dev/null | grep -q "Calcolatore di raffinazione"
}

open_browser() {
  [ "${NO_OPEN:-0}" = "1" ] && return 0
  nohup "$OPEN_BROWSER_BIN" "$URL" </dev/null >/dev/null 2>&1 &
}

# Server già attivo: apri semplicemente il browser.
if server_ready; then
  open_browser
  exit 0
fi

# Evita doppi avvii se si clicca due volte l'icona.
exec 9>"$DIR/.avvio.lock"
if ! flock -n 9; then
  for _ in $(seq 1 30); do
    server_ready && break
    sleep 0.5
  done
  server_ready && open_browser
  exit 0
fi

cd "$DIR" || exit 1

if [ ! -d node_modules ]; then
  if ! /usr/bin/npm install </dev/null >>"$LOG" 2>&1; then
    notify "Installazione dipendenze non riuscita. Dettagli in $LOG"
    exit 1
  fi
fi

# Avvia Vite in background, staccato dal terminale/processo del launcher.
nohup /usr/bin/npm run dev -- --host 127.0.0.1 --port "$PORT" --strictPort \
  </dev/null >>"$LOG" 2>&1 &
server_pid=$!

for _ in $(seq 1 60); do
  if server_ready; then
    open_browser
    exit 0
  fi
  if ! kill -0 "$server_pid" 2>/dev/null; then
    break
  fi
  sleep 0.5
done

notify "Avvio non riuscito. Dettagli in $LOG"
exit 1
