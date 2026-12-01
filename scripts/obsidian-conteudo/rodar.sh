#!/usr/bin/env bash
# Obsidian -> conteudo.xlsx. Roda com o Python do Alfred, que já tem o que o script usa
# (httpx e as bibliotecas do RAG, do Laya e do Ollama em services/_shared).
#   ./rodar.sh propor [--aba competencia] [--id windows] [--limite 5] [--refazer]
#   ./rodar.sh aplicar
set -euo pipefail
ALFRED_DIR="${ALFRED_DIR:-$HOME/dev/Alfred-Pennyworth}"
PY="$ALFRED_DIR/services/inbox/venv/bin/python"
[ -x "$PY" ] || { echo "Python do Alfred não encontrado em $PY (defina ALFRED_DIR)"; exit 1; }
cd "$(dirname "$0")"
export ALFRED_DIR
exec "$PY" -B -u obsidian_conteudo.py "$@"   # -B: sem __pycache__ no repositório
