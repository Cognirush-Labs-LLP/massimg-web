#!/usr/bin/env bash
# Builds src/pipeline/codecs/facedetect-wasm.generated.{js,wasm} from libfacedetection at a pinned
# commit. Needs git, network access and Docker. See README.md beside this file.
set -euo pipefail

UPSTREAM_URL=https://github.com/ShiqiYu/libfacedetection.git
UPSTREAM_COMMIT=acf7b254121927e7dced30e233a2e03119f28ea2
EMSDK_IMAGE=emscripten/emsdk:7.0.3@sha256:703408bd4840c3e2be1a774b7887bd2f70371e4be59c797a3de04e5e09144a11

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
SOURCE="$HERE/.source"
OUT_DIR=src/pipeline/codecs
OUT_NAME=facedetect-wasm.generated

if [ ! -d "$SOURCE/.git" ]; then
  git init --quiet "$SOURCE"
  git -C "$SOURCE" remote add origin "$UPSTREAM_URL"
fi
git -C "$SOURCE" fetch --quiet --depth 1 origin "$UPSTREAM_COMMIT"
git -C "$SOURCE" checkout --quiet --detach FETCH_HEAD
if [ "$(git -C "$SOURCE" rev-parse HEAD)" != "$UPSTREAM_COMMIT" ]; then
  echo "Upstream checkout is not $UPSTREAM_COMMIT" >&2
  exit 1
fi

# The repository is mounted at the same path every time: Emscripten embeds no absolute paths in a
# -O3 build, but a fixed mount keeps that from depending on it.
docker run --rm --user "$(id -u):$(id -g)" -e EM_CACHE=/tmp/emcache \
  -v "$ROOT":/work -w /work "$EMSDK_IMAGE" \
  em++ \
  3rd_party_builds/libfacedetection/.source/src/facedetectcnn.cpp \
  3rd_party_builds/libfacedetection/.source/src/facedetectcnn-model.cpp \
  3rd_party_builds/libfacedetection/.source/src/facedetectcnn-data.cpp \
  3rd_party_builds/libfacedetection/wrapper.cpp \
  -I3rd_party_builds/libfacedetection \
  -I3rd_party_builds/libfacedetection/.source/src \
  -O3 -msimd128 -mfpu=neon -D_ENABLE_NEON \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker \
  -sALLOW_MEMORY_GROWTH=1 -sFILESYSTEM=0 \
  -sEXPORTED_FUNCTIONS=_detect,_malloc,_free \
  -sEXPORTED_RUNTIME_METHODS=HEAPU8 \
  -o "$OUT_DIR/$OUT_NAME.js"

cd "$ROOT"
shasum -a 256 "$OUT_DIR/$OUT_NAME.wasm" "$OUT_DIR/$OUT_NAME.js"
