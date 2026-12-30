// The decisions behind opening a camera RAW file (Functional Design §5.8), kept apart from `raw.ts`
// so that unit tests can import them without the codec loader.
import type { CodecLimits } from '@/config/limits'
import type { PixelSize } from '@/domain/edit'

/** How far a stored preview's sides may be from the photo's and still stand in for it. */
const PREVIEW_TOLERANCE = 0.05

/**
 * Peak codec memory per photo pixel while LibRaw develops a RAW file and ImageMagick turns it
 * upright. Measured in all three engines: 19 to 22 bytes, for 6 to 50 megapixels. LibRaw allocates
 * outside ImageMagick's resource limits, so nothing else stops an over-budget decode.
 */
const DEVELOP_BYTES_PER_PIXEL = 22

function isClose(value: number, target: number): boolean {
  return Math.abs(value - target) <= target * PREVIEW_TOLERANCE
}

/** Both sizes are upright. */
export function isFullSizePreview(preview: PixelSize, photo: PixelSize): boolean {
  return isClose(preview.width, photo.width) && isClose(preview.height, photo.height)
}

export function isSameShape(preview: PixelSize, photo: PixelSize): boolean {
  return isClose(preview.width / preview.height, photo.width / photo.height)
}

export type RawPlan = 'preview' | 'develop' | 'too-large'

export function planRaw(photo: PixelSize, preview: PixelSize | null, limits: CodecLimits): RawPlan {
  if (preview !== null && isFullSizePreview(preview, photo)) {
    return preview.width * preview.height > limits.maximumImagePixels ? 'too-large' : 'preview'
  }
  return photo.width * photo.height * DEVELOP_BYTES_PER_PIXEL > limits.cacheBytes
    ? 'too-large'
    : 'develop'
}
