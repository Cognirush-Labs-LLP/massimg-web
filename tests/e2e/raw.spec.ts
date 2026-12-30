import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  buildPng,
  downloadResult,
  pressCompress,
  readFixture,
  readZip,
  scratchDir,
  selectFiles,
  waitForRunFinished,
  writeAt,
} from './journeys/support'

// Camera RAW (Functional Design §5.8). In every fixture the left half is light and the right half
// dark; the stored preview is blue, the sensor data gray and the tiny thumbnail red. So one sample
// from each side says which picture was opened and which way up it is. See
// scripts/build-raw-fixtures.mjs.
const RAW_MODULE_PATH = '/src/pipeline/codecs/raw.ts'
const DECODE_MODULE_PATH = '/src/pipeline/stages/decode.ts'
const LOADER_MODULE_PATH = '/src/pipeline/codecs/loader.ts'

const BLUE = { light: [60, 90, 240], dark: [10, 20, 90] }
const GRAY = { light: [255, 255, 255], dark: [74, 74, 74] }

/** JPEG compression and a rendered picture move a flat color by a few units. */
const TOLERANCE = 20

interface Color {
  light: number[]
  dark: number[]
}

function expectColor(actual: number[], expected: number[]) {
  actual.forEach((channel, i) => {
    expect(Math.abs(channel - expected[i]!), `${actual} is close to ${expected}`).toBeLessThan(
      TOLERANCE,
    )
  })
}

/** Decodes a fixture as Preview and a run do, and samples a pixel near two opposite corners. */
function decode(page: Page, folder: string, name: string) {
  return page.evaluate(
    async ({ rawPath, decodePath, bytes }) => {
      const { readSourceSize } = await import(/* @vite-ignore */ rawPath)
      const { decodeFrame } = await import(/* @vite-ignore */ decodePath)
      const source = new Uint8Array(bytes)
      const size = await readSourceSize(source)
      const frame = await decodeFrame(source)
      const at = (x: number, y: number) => {
        const i = (y * frame.width + x) * 4
        return Array.from(frame.pixels.slice(i, i + 3) as Uint8Array)
      }
      return {
        size: [size.width, size.height],
        decoded: [frame.width, frame.height],
        topLeft: at(10, 10),
        bottomRight: at(frame.width - 10, frame.height - 10),
      }
    },
    {
      rawPath: RAW_MODULE_PATH,
      decodePath: DECODE_MODULE_PATH,
      bytes: Array.from(readFixture(folder, name)),
    },
  )
}

const DECODED: { name: string; size: number[]; color: Color }[] = [
  { name: 'full-preview.nef', size: [236, 158], color: BLUE },
  { name: 'full-preview.dng', size: [236, 158], color: BLUE },
  { name: 'full-preview-portrait.dng', size: [158, 236], color: BLUE },
  { name: 'small-preview.dng', size: [240, 160], color: GRAY },
  { name: 'small-preview-portrait.dng', size: [160, 240], color: GRAY },
]

for (const { name, size, color } of DECODED) {
  test(`${name} opens as the photo, upright, and never as its thumbnail`, async ({ page }) => {
    await page.goto('/')
    const result = await decode(page, 'raw', name)

    expect(result.decoded).toEqual(size)
    expect(result.size).toEqual(size)
    expectColor(result.topLeft, color.light)
    expectColor(result.bottomRight, color.dark)
  })
}

test('an ordinary TIFF, which starts like many RAW files, still opens', async ({ page }) => {
  await page.goto('/')
  const result = await decode(page, 'decode', 'plain.tif')
  expect(result.decoded).toEqual([60, 40])
  expect(result.size).toEqual([60, 40])
})

test('a RAW file over the memory budget is refused from its header, and the codec stays usable', async ({
  page,
}) => {
  await page.goto('/')
  const refused = await page.evaluate(
    async ({ rawPath, loaderPath, bytes }) => {
      const { readSource, readSourceSize } = await import(/* @vite-ignore */ rawPath)
      const loader = await import(/* @vite-ignore */ loaderPath)
      loader.configureCodecLimits({ ...loader.currentCodecLimits(), cacheBytes: 2 ** 30 })
      const source = new Uint8Array(bytes)
      const size = await readSourceSize(source)
      const error = await readSource(source, () => 'opened').catch((e: Error) => e.name)
      return { size: [size.width, size.height], error }
    },
    {
      rawPath: RAW_MODULE_PATH,
      loaderPath: LOADER_MODULE_PATH,
      bytes: Array.from(readFixture('raw', 'too-large.dng')),
    },
  )
  expect(refused).toEqual({ size: [9000, 7000], error: 'RawTooLargeError' })

  expect((await decode(page, 'raw', 'full-preview.nef')).decoded).toEqual([236, 158])
})

/** Samples a displayed picture near its top left and bottom right corners. */
async function sampleImage(image: Locator) {
  await expect(image).toBeVisible({ timeout: 30_000 })
  return image.evaluate(async (element) => {
    // tests/e2e has no DOM lib (tsconfig.node.json), so the page globals are typed by hand.
    const picture = element as unknown as {
      decode(): Promise<void>
      naturalWidth: number
      naturalHeight: number
    }
    interface Context {
      drawImage(image: unknown, x: number, y: number): void
      getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray }
    }
    const { OffscreenCanvas } = globalThis as unknown as {
      OffscreenCanvas: new (w: number, h: number) => { getContext(id: '2d'): Context }
    }
    await picture.decode()
    const { naturalWidth: width, naturalHeight: height } = picture
    const context = new OffscreenCanvas(width, height).getContext('2d')
    context.drawImage(picture, 0, 0)
    const at = (x: number, y: number) =>
      Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3))
    return {
      size: [width, height],
      topLeft: at(Math.round(width * 0.1), Math.round(height * 0.1)),
      bottomRight: at(Math.round(width * 0.9), Math.round(height * 0.9)),
    }
  })
}

test('a RAW photo is shown in Preview, in its Original tab and in Edit, and saved as JPEG', async ({
  page,
}) => {
  test.slow()
  const dir = scratchDir('raw-single')
  const nef = readFixture('raw', 'full-preview.nef')

  await page.goto('/')
  await selectFiles(page, [writeAt(dir, 'holiday.nef', nef)])

  const compressed = await sampleImage(page.getByTestId('preview-image'))
  expect(compressed.size).toEqual([236, 158])
  expectColor(compressed.topLeft, BLUE.light)

  await page.getByTestId('preview-comparison-toggle').getByText('Original').click()
  await expect(page.getByTestId('preview-original-unavailable')).toHaveCount(0)
  const original = await sampleImage(page.getByTestId('preview-image'))
  expect(original.size).toEqual([236, 158])
  expectColor(original.topLeft, BLUE.light)
  expectColor(original.bottomRight, BLUE.dark)

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edited = await sampleImage(page.getByTestId('edit-frame-image'))
  expect(edited.size).toEqual([236, 158])
  expectColor(edited.topLeft, BLUE.light)
  await page.getByTestId('edit-rotate-right').click()
  await page.getByTestId('edit-apply').click()

  await pressCompress(page)
  await waitForRunFinished(page)
  const delivered = await downloadResult(page)
  expect(delivered.name).toBe('holiday.jpg')

  // Turned to the right, the light left half is on top.
  const saved = await page.evaluate(
    async ({ decodePath, bytes }) => {
      const { decodeFrame } = await import(/* @vite-ignore */ decodePath)
      const frame = await decodeFrame(new Uint8Array(bytes))
      const i = (10 * frame.width + frame.width - 10) * 4
      return {
        size: [frame.width, frame.height],
        topRight: Array.from(frame.pixels.slice(i, i + 3) as Uint8Array),
      }
    },
    { decodePath: DECODE_MODULE_PATH, bytes: Array.from(delivered.bytes) },
  )
  expect(saved.size).toEqual([158, 236])
  expectColor(saved.topRight, BLUE.light)
})

test('RAW photos get tiles, and one that is too large does not stop the batch', async ({
  page,
}) => {
  test.slow()
  const dir = scratchDir('raw-batch')
  const files = [
    writeAt(dir, 'one.nef', readFixture('raw', 'full-preview.nef')),
    writeAt(dir, 'two.dng', readFixture('raw', 'small-preview.dng')),
    writeAt(dir, 'huge.dng', readFixture('raw', 'too-large.dng')),
    writeAt(dir, 'plain.png', buildPng(320, 240, 1)),
  ]

  await page.goto('/')
  await selectFiles(page, files)

  const tile = (name: string) => page.getByTestId('gallery-tile').filter({ hasText: name })
  for (const name of ['one.nef', 'two.dng', 'huge.dng']) {
    // Both files with a small preview show it: a tile needs no more than that.
    const thumbnail = await sampleImage(tile(name).locator('img'))
    expectColor(thumbnail.topLeft, BLUE.light)
  }
  await expect(tile('one.nef')).toContainText('236')
  await expect(tile('huge.dng')).toContainText('9000')

  await pressCompress(page)
  await waitForRunFinished(page)
  await expect(page.getByTestId('processing-figure-succeeded')).toHaveText('3 succeeded')
  await expect(page.getByTestId('processing-figure-failed')).toHaveText('1 failed')
  await expect(page.getByTestId('processing-failures')).toContainText('huge.dng')
  await expect(page.getByTestId('processing-failures')).toContainText('Too large for this browser')

  const entries = readZip((await downloadResult(page)).bytes)
  expect(entries.map((entry) => entry.name).sort()).toEqual([
    'image_compression_report.txt',
    'one.jpg',
    'plain.png',
    'two.jpg',
  ])
})

test('a RAW type the app cannot open is refused by name', async ({ page }) => {
  const dir = scratchDir('raw-refused')
  const x3f = Buffer.alloc(1024)
  x3f.write('FOVb', 0, 'latin1')

  await page.goto('/')
  await selectFiles(page, [writeAt(dir, 'sigma.x3f', x3f), writeAt(dir, 'a.png', buildPng(32, 32))])
  await expect(page.getByTestId('rejection-entry')).toContainText('sigma.x3f')
  await expect(page.getByTestId('rejection-entry')).toContainText('camera raw')
})
