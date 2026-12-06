// Typed boundary over libfacedetection's WebAssembly build. The generated loader and binary sit
// beside this file and are rebuilt by 3rd_party_builds/libfacedetection/build.sh.

import createFaceDetectModule, { type FaceDetectWasmModule } from './facedetect-wasm.generated.js'

/** One detection in the coordinates of the image passed to `detectRaw`. */
export interface RawDetection {
  /** 0–100. */
  score: number
  x: number
  y: number
  width: number
  height: number
  /** Five (x, y) pairs, flattened, in the detector's order: eyes, nose tip, mouth corners. */
  landmarks: number[]
}

const RESULT_STRIDE_SHORTS = 16

let modulePromise: Promise<FaceDetectWasmModule> | null = null

function loadModule(): Promise<FaceDetectWasmModule> {
  if (!modulePromise) {
    // A failed load (the .wasm fetch dropped) is forgotten, so the next use retries rather than
    // failing for the rest of the worker's life.
    modulePromise = createFaceDetectModule().catch((error: unknown) => {
      modulePromise = null
      throw error
    })
  }
  return modulePromise
}

export async function initFaceDetector(): Promise<void> {
  await loadModule()
}

/** `bgr` is tightly packed, three bytes per pixel, blue first. */
export async function detectRaw(
  bgr: Uint8Array,
  width: number,
  height: number,
): Promise<RawDetection[]> {
  const wasm = await loadModule()
  const input = wasm._malloc(bgr.length)
  if (input === 0) {
    throw new Error('face detector: out of memory for the input image')
  }

  try {
    wasm.HEAPU8.set(bgr, input)
    const result = wasm._detect(input, width, height, width * 3)
    if (result === 0) {
      throw new Error('face detector: out of memory for the result buffer')
    }

    const view = new DataView(wasm.HEAPU8.buffer)
    const count = view.getInt32(result, true)
    const detections: RawDetection[] = []
    for (let face = 0; face < count; face++) {
      const base = result + 4 + face * RESULT_STRIDE_SHORTS * 2
      const short = (index: number): number => view.getInt16(base + index * 2, true)
      const landmarks: number[] = []
      for (let index = 5; index < 15; index++) {
        landmarks.push(short(index))
      }
      detections.push({
        score: short(0),
        x: short(1),
        y: short(2),
        width: short(3),
        height: short(4),
        landmarks,
      })
    }
    return detections
  } finally {
    wasm._free(input)
  }
}
