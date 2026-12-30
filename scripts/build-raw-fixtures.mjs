#!/usr/bin/env node
// Generates the camera RAW fixtures in tests/fixtures/raw/ (Functional Design §5.8). Run with
// `node scripts/build-raw-fixtures.mjs`; regenerating produces byte-identical files.
//
// Each is laid out as cameras do it: a TIFF whose first image is a tiny thumbnail, with the sensor
// data and the camera's JPEG preview in sub-images. Real photos are too large to commit. The one
// NEF matters most: with no DNG tags to give it away, ImageMagick on its own opens its thumbnail.
//
// The left half of every picture is light and the right half dark, so a test can see which way up
// it is. The preview is blue and the sensor data gray, so a test can see which one was opened.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ImageMagick,
  MagickFormat,
  MagickReadSettings,
  initializeImageMagick,
} from '@imagemagick/magick-wasm'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'tests', 'fixtures', 'raw')

await initializeImageMagick(
  readFileSync(
    join(ROOT, 'node_modules', '@imagemagick', 'magick-wasm', 'dist', 'x86', 'magick.wasm'),
  ),
)

/** A `width` x `height` array of `channels` values per pixel, from the light and the dark color. */
function halves(ArrayType, width, height, light, dark) {
  const channels = light.length
  const out = new ArrayType(width * height * channels)
  for (let i = 0; i < width * height; i++) {
    out.set(i % width < width / 2 ? light : dark, i * channels)
  }
  return out
}

function previewJpeg(width, height) {
  const settings = new MagickReadSettings({ width, height, format: MagickFormat.Rgb, depth: 8 })
  const pixels = halves(Uint8Array, width, height, [60, 90, 240], [10, 20, 90])
  return ImageMagick.read(pixels, settings, (image) => {
    image.quality = 90
    return image.write(MagickFormat.Jpeg, (data) => new Uint8Array(data))
  })
}

// ---------------------------------------------------------------------------------------------
// A little-endian TIFF writer. An entry is [tag, type, values]; a value of `{ ref }` is replaced
// by the file offset of that block.
// ---------------------------------------------------------------------------------------------

const BYTE = 1
const ASCII = 2
const SHORT = 3
const LONG = 4
const RATIONAL = 5
const SRATIONAL = 10
const TYPE_BYTES = { [BYTE]: 1, [ASCII]: 1, [SHORT]: 2, [LONG]: 4, [RATIONAL]: 8, [SRATIONAL]: 8 }

function writeTiff(directories, blocks) {
  const even = (n) => n + (n % 2)
  const valueBytes = ([, type, values]) => values.length * TYPE_BYTES[type]
  const directoryBytes = (entries) =>
    2 +
    entries.length * 12 +
    4 +
    entries.reduce((sum, e) => sum + (valueBytes(e) > 4 ? even(valueBytes(e)) : 0), 0)

  const offsets = {}
  let end = 8
  for (const [name, entries] of Object.entries(directories)) {
    offsets[name] = end
    end += directoryBytes(entries)
  }
  for (const [name, bytes] of Object.entries(blocks)) {
    offsets[name] = end
    end += even(bytes.byteLength)
  }

  const out = Buffer.alloc(end)
  out.write('II', 0, 'latin1')
  out.writeUInt16LE(42, 2)
  out.writeUInt32LE(offsets.first, 4)

  const put = {
    [BYTE]: (v, at) => out.writeUInt8(v, at),
    [ASCII]: (v, at) => out.writeUInt8(v, at),
    [SHORT]: (v, at) => out.writeUInt16LE(v, at),
    [LONG]: (v, at) => out.writeUInt32LE(v, at),
    [RATIONAL]: ([a, b], at) => out.writeUInt32LE(b, out.writeUInt32LE(a, at)),
    [SRATIONAL]: ([a, b], at) => out.writeInt32LE(b, out.writeInt32LE(a, at)),
  }

  for (const [name, entries] of Object.entries(directories)) {
    let at = out.writeUInt16LE(entries.length, offsets[name])
    let extra = at + entries.length * 12 + 4
    for (const entry of [...entries].sort((a, b) => a[0] - b[0])) {
      const [tag, type, values] = entry
      out.writeUInt16LE(tag, at)
      out.writeUInt16LE(type, at + 2)
      out.writeUInt32LE(values.length, at + 4)
      let valueAt = at + 8
      if (valueBytes(entry) > 4) {
        out.writeUInt32LE(extra, at + 8)
        valueAt = extra
        extra += even(valueBytes(entry))
      }
      for (const value of values) {
        put[type](value?.ref === undefined ? value : offsets[value.ref], valueAt)
        valueAt += TYPE_BYTES[type]
      }
      at += 12
    }
  }
  for (const [name, bytes] of Object.entries(blocks)) {
    Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).copy(out, offsets[name])
  }
  return out
}

const text = (value) => [...Buffer.from(`${value}\0`, 'latin1')]

const DNG_TAGS = [
  [50706, BYTE, [1, 4, 0, 0]], // DNGVersion
  [50707, BYTE, [1, 1, 0, 0]], // DNGBackwardVersion
  [50708, ASCII, text('Test Fixture')], // UniqueCameraModel
  [
    50721, // ColorMatrix1: XYZ to the camera's color, here plain linear sRGB
    SRATIONAL,
    [32405, -15371, -4985, -9693, 18760, 416, 556, -2040, 10572].map((v) => [v, 10000]),
  ],
  [
    50728, // AsShotNeutral
    RATIONAL,
    [
      [1, 1],
      [1, 1],
      [1, 1],
    ],
  ],
  [50778, SHORT, [21]], // CalibrationIlluminant1: D65
]

/** `photo` and `preview` are stored sizes; `orientation` turns both when they are displayed. */
function raw({ photo, preview, orientation = 1, sensor, isDng = true }) {
  const jpeg = previewJpeg(...preview)
  const thumbnail = halves(Uint8Array, 24, 16, [220, 40, 40], [90, 10, 10])
  return writeTiff(
    {
      first: [
        [254, LONG, [1]], // NewSubfileType: a reduced-size image
        [256, LONG, [24]],
        [257, LONG, [16]],
        [258, SHORT, [8, 8, 8]],
        [259, SHORT, [1]], // uncompressed
        [262, SHORT, [2]], // RGB
        [271, ASCII, text(isDng ? 'Test' : 'NIKON CORPORATION')],
        [272, ASCII, text(isDng ? 'Fixture' : 'NIKON FIXTURE')],
        [273, LONG, [{ ref: 'thumbnail' }]],
        [274, SHORT, [orientation]],
        [277, SHORT, [3]],
        [278, LONG, [16]],
        [279, LONG, [thumbnail.byteLength]],
        [330, LONG, [{ ref: 'sensorDirectory' }, { ref: 'previewDirectory' }]],
        ...(isDng ? DNG_TAGS : []),
      ],
      sensorDirectory: [
        [254, LONG, [0]],
        [256, LONG, [photo[0]]],
        [257, LONG, [photo[1]]],
        [258, SHORT, [16]],
        [259, SHORT, [1]],
        [262, SHORT, [32803]], // color filter array
        [273, LONG, [{ ref: 'sensor' }]],
        [277, SHORT, [1]],
        [278, LONG, [photo[1]]],
        [279, LONG, [photo[0] * photo[1] * 2]],
        [33421, SHORT, [2, 2]], // CFARepeatPatternDim
        [33422, BYTE, [0, 1, 1, 2]], // CFAPattern: RGGB
        [50717, LONG, [65535]], // WhiteLevel
      ],
      previewDirectory: [
        [254, LONG, [1]],
        [256, LONG, [preview[0]]],
        [257, LONG, [preview[1]]],
        [258, SHORT, [8, 8, 8]],
        [259, SHORT, [7]], // JPEG
        [262, SHORT, [6]], // YCbCr
        [273, LONG, [{ ref: 'preview' }]],
        [277, SHORT, [3]],
        [278, LONG, [preview[1]]],
        [279, LONG, [jpeg.byteLength]],
      ],
    },
    { thumbnail, preview: jpeg, sensor },
  )
}

const PHOTO = [240, 160]
const sensor = halves(Uint16Array, ...PHOTO, [40000], [4000])

const FIXTURES = {
  'full-preview.nef': raw({ photo: PHOTO, preview: [236, 158], sensor, isDng: false }),
  'full-preview.dng': raw({ photo: PHOTO, preview: [236, 158], sensor }),
  'small-preview.dng': raw({ photo: PHOTO, preview: [120, 80], sensor }),
  'full-preview-portrait.dng': raw({ photo: PHOTO, preview: [236, 158], orientation: 6, sensor }),
  'small-preview-portrait.dng': raw({ photo: PHOTO, preview: [120, 80], orientation: 6, sensor }),
  // Declares 63 megapixels and holds none of them: it must be refused before anything is decoded.
  'too-large.dng': raw({ photo: [9000, 7000], preview: [126, 98], sensor: new Uint16Array(64) }),
}

mkdirSync(OUT_DIR, { recursive: true })
for (const [name, bytes] of Object.entries(FIXTURES)) {
  writeFileSync(join(OUT_DIR, name), bytes)
  console.log(`${name}  ${bytes.length} bytes`)
}
