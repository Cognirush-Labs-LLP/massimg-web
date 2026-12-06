// Hand-written types for the Emscripten loader beside this file (built by
// 3rd_party_builds/libfacedetection/build.sh). Only the members that build exports.

export interface FaceDetectWasmModule {
  /** Replaced by a new view whenever the heap grows: read it after every call, never cache it. */
  HEAPU8: Uint8Array
  _malloc(size: number): number
  _free(pointer: number): void
  /** Returns a pointer to the result buffer (layout in wrapper.cpp), or 0 if it could not be allocated. */
  _detect(bgrPointer: number, width: number, height: number, step: number): number
}

export default function createFaceDetectModule(
  moduleArg?: Record<string, unknown>,
): Promise<FaceDetectWasmModule>
