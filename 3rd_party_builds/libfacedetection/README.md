# libfacedetection → WebAssembly

Builds the face detector behind Hide Faces (`docs/hide-faces.md`) from
[libfacedetection](https://github.com/ShiqiYu/libfacedetection) (BSD-3-Clause, the YuNet model with
its weights compiled into the C++ source).

Only our own files live here. `build.sh` fetches the upstream source into `.source/` (gitignored)
at a pinned commit. The output is committed, so a normal `pnpm build` needs neither Docker nor
network access:

- `src/pipeline/codecs/facedetect-wasm.generated.wasm`
- `src/pipeline/codecs/facedetect-wasm.generated.js` (Emscripten's ES-module loader)

## Rebuild

```sh
pnpm build:facedetect
```

Needs git, network access and Docker. It takes a few minutes, because Emscripten compiles its system
libraries afresh each time instead of reusing a cache. It prints the SHA-256 of both outputs.

| Input            | Pinned to                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| libfacedetection | `acf7b254121927e7dced30e233a2e03119f28ea2` (2026-06-28)                                                 |
| Emscripten       | 7.0.3, image `emscripten/emsdk@sha256:703408bd4840c3e2be1a774b7887bd2f70371e4be59c797a3de04e5e09144a11` |

The build is reproducible: two builds on 2026-12-06 gave byte-identical output.

| Output                           | SHA-256                                                            |
| -------------------------------- | ------------------------------------------------------------------ |
| `facedetect-wasm.generated.wasm` | `036930dd4a90ccbbc03549c7354fdaf4f27c8f3cc44e790deffbf9900dda4950` |
| `facedetect-wasm.generated.js`   | `0218c5ca93743f8eb510a83ff1c876e5d03a14d63954cc22b1f760fa050920f9` |

Emscripten 7.0.3 warns `unexpected binaryen version: 134 (expected 133)`. That comes from the image
itself, and the output is unaffected.

## Flags worth knowing

- `-msimd128 -mfpu=neon -D_ENABLE_NEON` compiles the library's ARM NEON code path, which Emscripten
  translates to WebAssembly SIMD. Measured against a plain build: identical detections, the same
  size, about 2.4× faster. WebAssembly SIMD is available at the project's browser floor
  (Safari 16.4).
- `-sENVIRONMENT=web,worker` keeps Node-only code out of the loader. The detector runs in pipeline
  workers and in the page.
- `-sALLOW_MEMORY_GROWTH=1` is needed because the heap grows with the image size. It never shrinks,
  so `src/pipeline/stages/faces-plan.ts` tiles large passes to bound it.

## Files

- `wrapper.cpp`: the single exported `detect()` and the result-buffer layout.
- `facedetection_export.h`: stands in for the header upstream's CMake would generate.
- `build.sh`: fetches the source, then compiles inside the pinned Emscripten image.
