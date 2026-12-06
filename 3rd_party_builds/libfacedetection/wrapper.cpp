// The one function the browser calls. libfacedetection writes its results into a caller-owned
// buffer of FACEDETECTION_RESULT_BUFFER_SIZE bytes; owning it here keeps JavaScript to a single
// pixel allocation per call.
//
// Result layout (see facedetect_cnn in upstream src/facedetectcnn-model.cpp): an int32 face count,
// then FACEDETECTION_RESULT_STRIDE_SHORTS int16 values per face: score x 100, x, y, width, height,
// then five landmark (x, y) pairs. The pointer is valid until the next call.

#include <emscripten/emscripten.h>
#include <stdlib.h>

#include "facedetection_export.h"
#include "facedetectcnn.h"

static unsigned char *result_buffer = nullptr;

extern "C" EMSCRIPTEN_KEEPALIVE int *detect(unsigned char *bgr, int width, int height, int step) {
  if (!result_buffer) {
    result_buffer = static_cast<unsigned char *>(malloc(FACEDETECTION_RESULT_BUFFER_SIZE));
    if (!result_buffer) return nullptr;
  }
  return facedetect_cnn(result_buffer, bgr, width, height, step);
}
