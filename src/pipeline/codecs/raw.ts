// Opening camera RAW files (Functional Design §5.8). ImageMagick's TIFF reader opens the first image
// in a TIFF-based RAW, which is usually a tiny thumbnail, so every place that opens a source goes
// through here instead of calling `ImageMagick.read` on the bytes.
//
// A RAW holds sensor data and, usually, a JPEG preview the camera made from it. A preview as large as
// the photo is used as the photo: it carries the camera's own light and colour correction. Otherwise
// LibRaw, which is part of the ImageMagick build, develops the sensor data.

import type { IMagickImage, MagickReadSettings as ReadSettings } from '@imagemagick/magick-wasm'
import { mayBeRaw } from '@/domain/classify'
import type { PixelSize } from '@/domain/edit'
import { currentCodecLimits, ensureImageMagick } from './loader'
import { isFullSizePreview, isSameShape, planRaw } from './raw-plan'

type Magick = Awaited<ReturnType<typeof ensureImageMagick>>

/** The photo is larger than this device's codec budget can develop. */
export class RawTooLargeError extends Error {
  constructor(size: PixelSize) {
    super(`a ${size.width}x${size.height} RAW file is over the codec budget`)
    this.name = 'RawTooLargeError'
  }
}

interface RawFile {
  /** Upright, like `preview.size`. */
  size: PixelSize
  preview: { jpeg: Uint8Array<ArrayBuffer>; size: PixelSize } | null
}

function ping(magick: Magick, bytes: Uint8Array, settings?: ReadSettings) {
  const image = magick.MagickImage.create()
  try {
    image.ping(bytes, settings)
    // The four orientations from LeftTop (5) to LeftBottom (8) lie on their side.
    const sideways = Number(image.orientation) >= 5
    const thumbnail = image.getProfile('dng:thumbnail')?.data
    return {
      size: sideways
        ? { width: image.height, height: image.width }
        : { width: image.width, height: image.height },
      // Copied: this is a view onto codec memory that `dispose` frees.
      thumbnail: thumbnail && new Uint8Array(thumbnail),
    }
  } finally {
    image.dispose()
  }
}

/** `Dng` stands for every RAW format: ImageMagick gives them all to LibRaw, which tells them apart. */
function rawSettings(magick: Magick): ReadSettings {
  const settings = new magick.MagickReadSettings()
  settings.format = magick.MagickFormat.Dng
  return settings
}

/** `null` for anything LibRaw does not recognise, which includes an ordinary TIFF. */
function readRaw(magick: Magick, bytes: Uint8Array): RawFile | null {
  if (!mayBeRaw(bytes)) return null

  const settings = rawSettings(magick)
  settings.setDefine('dng:read-thumbnail', 'true')

  let raw: ReturnType<typeof ping>
  try {
    raw = ping(magick, bytes, settings)
  } catch {
    return null
  }

  try {
    const jpeg = raw.thumbnail
    // Some old cameras store the preview as bare pixels, which nothing here can open.
    const isJpeg = jpeg !== undefined && jpeg[0] === 0xff && jpeg[1] === 0xd8
    return { size: raw.size, preview: isJpeg ? { jpeg, size: ping(magick, jpeg).size } : null }
  } catch {
    return { size: raw.size, preview: null }
  }
}

/**
 * `ImageMagick.read` for a source file of any format. `use` also receives the bytes that were
 * opened, which are the preview's when that stands in for the photo.
 */
export async function readSource<T>(
  source: Uint8Array,
  use: (image: IMagickImage, opened: Uint8Array) => T,
): Promise<T> {
  const magick = await ensureImageMagick()
  const raw = readRaw(magick, source)
  if (raw === null) return magick.ImageMagick.read(source, (image) => use(image, source))

  const plan = planRaw(raw.size, raw.preview?.size ?? null, currentCodecLimits())
  if (plan === 'too-large') throw new RawTooLargeError(raw.size)
  if (plan === 'preview' && raw.preview !== null) {
    const { jpeg } = raw.preview
    return magick.ImageMagick.read(jpeg, (image) => use(image, jpeg))
  }
  return magick.ImageMagick.read(source, rawSettings(magick), (image) => use(image, source))
}

/** The upright size `readSource` will produce, without decoding. */
export async function readSourceSize(source: Uint8Array): Promise<PixelSize> {
  const magick = await ensureImageMagick()
  const raw = readRaw(magick, source)
  if (raw === null) return ping(magick, source).size

  const { size, preview } = raw
  return preview !== null && isFullSizePreview(preview.size, size) ? preview.size : size
}

/**
 * The source as an image a browser can draw: the photo exactly as `readSource` opens it. For a small
 * tile, `forTile` accepts a smaller preview rather than developing the whole photo.
 */
export async function readDrawable(source: Uint8Array, { forTile = false } = {}): Promise<Blob> {
  const magick = await ensureImageMagick()
  const raw = readRaw(magick, source)
  if (raw?.preview && (forTile ? isSameShape : isFullSizePreview)(raw.preview.size, raw.size)) {
    return new Blob([raw.preview.jpeg], { type: 'image/jpeg' })
  }

  return readSource(source, (image) => {
    image.autoOrient()
    image.removeProfile('exif')
    image.quality = 92
    const [format, type] = image.hasAlpha
      ? ([magick.MagickFormat.Png, 'image/png'] as const)
      : ([magick.MagickFormat.Jpeg, 'image/jpeg'] as const)
    return image.write(format, (data) => new Blob([new Uint8Array(data)], { type }))
  })
}
