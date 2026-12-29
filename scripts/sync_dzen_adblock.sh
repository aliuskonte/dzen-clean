#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_DIR="$(cd "$SCRIPT_DIR/../dzen-adblock" && pwd)"

if [ -n "${DZEN_ADBLOCK_DIR:-}" ]; then
  LIVE_DIR="$DZEN_ADBLOCK_DIR"
elif [ "$(uname -s)" = "Linux" ]; then
  LIVE_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/yandex-browser/dzen-adblock"
else
  LIVE_DIR="$HOME/Library/Application Support/Yandex/dzen-adblock"
fi

MODE="${1:---check}"

case "$MODE" in
  --check)
    if [ ! -d "$LIVE_DIR" ]; then
      echo "MISSING live directory: $LIVE_DIR"
      exit 1
    fi
    if diff -ru -x '_metadata' -x '.DS_Store' "$SRC_DIR" "$LIVE_DIR"; then
      echo "OK: $SRC_DIR and $LIVE_DIR are identical."
    else
      echo "DIFF: run '$0 --apply' to update live extension files, or '$0 --pull' to copy from live."
      exit 2
    fi
    ;;
  --apply)
    mkdir -p "$LIVE_DIR"
    cp -v "$SRC_DIR"/{manifest.json,rules.json,dzen.css,dzen-main.js} "$LIVE_DIR"/
    echo "Applied project files to $LIVE_DIR. Click 'Обновить' on browser://extensions/."
    ;;
  --pull)
    cp -v "$LIVE_DIR"/{manifest.json,rules.json,dzen.css,dzen-main.js} "$SRC_DIR"/
    echo "Pulled live files into $SRC_DIR."
    ;;
  -h|--help)
    echo "Usage: [DZEN_ADBLOCK_DIR=/custom/path] $0 [--check|--apply|--pull]"
    ;;
  *)
    echo "Usage: [DZEN_ADBLOCK_DIR=/custom/path] $0 [--check|--apply|--pull]"
    exit 1
    ;;
esac
