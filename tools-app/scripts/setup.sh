#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

HAS_GUM=0
if command -v gum >/dev/null 2>&1; then
  HAS_GUM=1
fi

banner() {
  if [ "$HAS_GUM" -eq 1 ]; then
    gum style \
      --foreground 0 --background 226 \
      --border double --border-foreground 0 \
      --padding "0 2" --margin "1 0" --bold \
      "$1"
  else
    printf "\n== %s ==\n\n" "$1"
  fi
}

info() {
  if [ "$HAS_GUM" -eq 1 ]; then
    gum style --foreground 226 --bold "→ $1"
  else
    printf "→ %s\n" "$1"
  fi
}

success() {
  if [ "$HAS_GUM" -eq 1 ]; then
    gum style --foreground 42 --bold "✓ $1"
  else
    printf "✓ %s\n" "$1"
  fi
}

fail() {
  if [ "$HAS_GUM" -eq 1 ]; then
    gum style --foreground 196 --bold "✗ $1" >&2
  else
    printf "✗ %s\n" "$1" >&2
  fi
  exit 1
}

run_step() {
  local title="$1"
  shift
  if [ "$HAS_GUM" -eq 1 ] && [ -t 1 ]; then
    gum spin --spinner dot --title "$title" -- "$@"
  else
    info "$title"
    "$@"
  fi
}

banner "cfarfan.com // Dependency Setup"

if ! command -v mise >/dev/null 2>&1; then
  fail "mise is not installed. Install it from https://mise.jdx.dev and re-run."
fi

NODE_VERSION="$(tr -d '[:space:]' < "$ROOT_DIR/.nvmrc" 2>/dev/null || echo "24")"

info "Trusting project directory in mise"
mise trust --yes "$ROOT_DIR" >/dev/null 2>&1 || true

run_step "Installing Node ${NODE_VERSION} via mise..." mise install "node@${NODE_VERSION}"
success "Node ${NODE_VERSION} ready ($(mise exec -- node -v), npm $(mise exec -- npm -v))"

if [ -f "$ROOT_DIR/package-lock.json" ]; then
  run_step "Installing npm dependencies (npm ci)..." mise exec -- npm ci
else
  run_step "Installing npm dependencies (npm install)..." mise exec -- npm install
fi
success "npm dependencies installed"

if [ "$HAS_GUM" -eq 1 ]; then
  gum style \
    --border rounded --border-foreground 42 \
    --padding "0 2" --margin "1 0" \
    "All dependencies installed! Run 'make dev' to start or 'make build' to compile."
else
  printf "\nAll dependencies installed! Run 'make dev' to start or 'make build' to compile.\n"
fi
