#!/usr/bin/env bash
# Builds src/pipeline/codecs/oxipng-9.1.5.wasm and oxipng-wasm.generated.{js,d.ts} from jSquash's
# oxipng wrapper at a pinned commit, with oxipng pinned to 9.1.5 by the Cargo.lock beside this file.
# Needs git, network access, rustup, wasm-pack and Homebrew LLVM. See README.md beside this file.
set -euo pipefail

UPSTREAM_URL=https://github.com/jamsinclair/jSquash.git
UPSTREAM_COMMIT=da47a2be3b302beb5a5ae164a2ab7aa21a041d90
RUST_TOOLCHAIN=nightly-2026-10-02
RUSTC_VERSION='rustc 1.101.0-nightly (c36f14571 2026-10-01)'
CLANG_VERSION='clang version 20.1.5'
WASM_PACK_VERSION='wasm-pack 0.13.1'
EXPECTED_WASM_SHA256=ba1c4db734a50aac845ba98cc356c82f83ddf1d3d22d02e3a54deaa35e3bafb1

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
SOURCE="$HERE/.source"
CRATE="$SOURCE/packages/oxipng/codec"
OUT_DIR="$ROOT/src/pipeline/codecs"
WASM_NAME=oxipng-9.1.5.wasm
GLUE_NAME=oxipng-wasm.generated
LLVM_BIN=${LLVM_BIN:-$(brew --prefix llvm 2>/dev/null)/bin}

fail() {
  echo "$1" >&2
  exit 1
}

# The bytes depend on the exact compilers: Apple clang 21, for one, gives a working but different binary.
rustup run "$RUST_TOOLCHAIN" rustc --version 2>/dev/null | grep -qxF "$RUSTC_VERSION" ||
  fail "Needs $RUSTC_VERSION: rustup toolchain install $RUST_TOOLCHAIN --profile minimal --target wasm32-unknown-unknown"
"$LLVM_BIN/clang" --version 2>/dev/null | grep -qF "$CLANG_VERSION" ||
  fail "Needs Homebrew LLVM ($CLANG_VERSION) in $LLVM_BIN; set LLVM_BIN to its bin directory"
[ -x "$LLVM_BIN/llvm-ar" ] || fail "Needs llvm-ar in $LLVM_BIN"
wasm-pack --version 2>/dev/null | grep -qxF "$WASM_PACK_VERSION" || fail "Needs $WASM_PACK_VERSION"

if [ ! -d "$SOURCE/.git" ]; then
  git init --quiet "$SOURCE"
  git -C "$SOURCE" remote add origin "$UPSTREAM_URL"
fi
git -C "$SOURCE" fetch --quiet --depth 1 origin "$UPSTREAM_COMMIT"
git -C "$SOURCE" checkout --quiet --force --detach FETCH_HEAD
if [ "$(git -C "$SOURCE" rev-parse HEAD)" != "$UPSTREAM_COMMIT" ]; then
  fail "Upstream checkout is not $UPSTREAM_COMMIT"
fi

cp "$HERE/Cargo.lock" "$CRATE/Cargo.lock"
rm -rf "$CRATE/pkg"

# RUSTUP_TOOLCHAIN outranks upstream's rust-toolchain file, which names an undated nightly. Apple's
# ar writes no symbol index for wasm objects, which leaves libdeflate's symbols undefined at link.
(
  cd "$CRATE"
  RUSTUP_TOOLCHAIN="$RUST_TOOLCHAIN" \
    CFLAGS="-DUNALIGNED_ACCESS_IS_FAST=1" \
    CC_wasm32_unknown_unknown="$LLVM_BIN/clang" \
    AR_wasm32_unknown_unknown="$LLVM_BIN/llvm-ar" \
    wasm-pack build -t web -- --locked
)

ACTUAL_WASM_SHA256=$(shasum -a 256 "$CRATE/pkg/squoosh_oxipng_bg.wasm" | cut -d' ' -f1)
if [ "$ACTUAL_WASM_SHA256" != "$EXPECTED_WASM_SHA256" ]; then
  fail "Built WASM is $ACTUAL_WASM_SHA256, not the recorded $EXPECTED_WASM_SHA256; left in $CRATE/pkg"
fi

cp "$CRATE/pkg/squoosh_oxipng_bg.wasm" "$OUT_DIR/$WASM_NAME"
sed "s/squoosh_oxipng_bg\.wasm/$WASM_NAME/" "$CRATE/pkg/squoosh_oxipng.js" > "$OUT_DIR/$GLUE_NAME.js"
cp "$CRATE/pkg/squoosh_oxipng.d.ts" "$OUT_DIR/$GLUE_NAME.d.ts"

cd "$ROOT"
shasum -a 256 "src/pipeline/codecs/$WASM_NAME" "src/pipeline/codecs/$GLUE_NAME.js" \
  "src/pipeline/codecs/$GLUE_NAME.d.ts"
