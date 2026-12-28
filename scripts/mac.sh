#!/bin/sh
# Prefer the optional project-local toolchain (supporting git worktrees and
# host arm64 / x86_64 architecture selection), otherwise use the system Rust.
set -eu
cd "$(dirname "$0")/.."
export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-10.15}"

TOOLS_DIR="$PWD/.tools"
if [ ! -x "$TOOLS_DIR/cargo/bin/cargo" ] && command -v git >/dev/null 2>&1; then
  COMMON_GIT_DIR="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null || true)"
  if [ -n "$COMMON_GIT_DIR" ]; then
    CANDIDATE_TOOLS="$(dirname "$COMMON_GIT_DIR")/.tools"
    if [ -x "$CANDIDATE_TOOLS/cargo/bin/cargo" ]; then
      TOOLS_DIR="$CANDIDATE_TOOLS"
    fi
  fi
fi

if [ -x "$TOOLS_DIR/cargo/bin/cargo" ]; then
  export CARGO_HOME="$TOOLS_DIR/cargo"
  export RUSTUP_HOME="$TOOLS_DIR/rustup"
  HOST_ARCH="$(uname -m 2>/dev/null || echo x86_64)"
  if [ "$HOST_ARCH" = "arm64" ] && [ -x "$RUSTUP_HOME/toolchains/stable-aarch64-apple-darwin/bin/cargo" ]; then
    LOCAL_TOOLCHAIN="$RUSTUP_HOME/toolchains/stable-aarch64-apple-darwin"
  elif [ -x "$RUSTUP_HOME/toolchains/stable-x86_64-apple-darwin/bin/cargo" ]; then
    LOCAL_TOOLCHAIN="$RUSTUP_HOME/toolchains/stable-x86_64-apple-darwin"
  elif [ -x "$RUSTUP_HOME/toolchains/stable-aarch64-apple-darwin/bin/cargo" ]; then
    LOCAL_TOOLCHAIN="$RUSTUP_HOME/toolchains/stable-aarch64-apple-darwin"
  else
    LOCAL_TOOLCHAIN=""
  fi
  if [ -n "$LOCAL_TOOLCHAIN" ]; then
    export PATH="$LOCAL_TOOLCHAIN/bin:$CARGO_HOME/bin:$PATH"
  else
    export PATH="$CARGO_HOME/bin:$PATH"
  fi
fi

case "${1:-dev}" in
  dev) exec npm exec -- tauri dev ;;
  build) exec npm exec -- tauri build --bundles app,dmg -- --locked ;;
  build-arm64) exec npm exec -- tauri build --target aarch64-apple-darwin --bundles app,dmg -- --locked ;;
  build-universal) exec npm exec -- tauri build --target universal-apple-darwin --bundles app,dmg -- --locked ;;
  test) export RUST_TEST_THREADS="${RUST_TEST_THREADS:-1}"; exec cargo test --locked --manifest-path src-tauri/Cargo.toml ;;
  *) echo 'Usage: sh scripts/mac.sh [dev|build|build-arm64|build-universal|test]' >&2; exit 2 ;;
esac
