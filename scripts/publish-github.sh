#!/usr/bin/env sh
# Cria o repositório no seu GitHub e envia o código. Requer o GitHub CLI (gh) autenticado: gh auth login
set -e
NAME="${1:-planejamento-estrategico-igreja}"
VISIBILITY="${2:---private}"   # use --public para repositório público
[ -d .git ] || { git init -b main && git add -A && git commit -m "Sistema de planejamento estratégico para igrejas"; }
gh repo create "$NAME" "$VISIBILITY" --source=. --remote=origin --push
