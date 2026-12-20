#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/xorn-registry-target}"
cd "$(dirname "$0")/../contracts/xorn-registry"
case "${1:-test}" in
  test) cargo test --locked ;;
  build) stellar contract build --manifest-path Cargo.toml --out-dir target/wasm ;;
  fmt) cargo fmt --check ;;
  *) echo 'Use test, build or fmt' >&2; exit 2 ;;
esac
