import { expect, test, type Page } from '@playwright/test'
import {
  buildPng,
  downloadResult,
  pressCompress,
  readFixture,
  readZip,
  RUN_TIMEOUT,
  scratchDir,
  selectFiles,
  waitForRunFinished,
  writeAt,
} from './support'

// Journey: Hide faces (docs/hide-faces.md) through the real interface. The option lives under
// Additional options in the side panel; faces are found on the device and blurred before saving.

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

// The first labelled face of tests/fixtures/faces/crew-group.jpg (expected.json), and a patch of
// plain background well away from every face.
const FACE: Rect = { x: 396, y: 178, width: 63, height: 88 }
const BACKGROUND: Rect = { x: 20, y: 20, width: 80, height: 80 }

// The browser APIs used inside page callbacks, declared minimally because tests/e2e has no DOM lib.
interface Bitmap {
  width: number
  height: number
}
declare function createImageBitmap(source: Blob): Promise<Bitmap>
declare const OffscreenCanvas: new (
  width: number,
  height: number,
) => {
  getContext(id: '2d'): {
    drawImage(image: Bitmap, x: number, y: number): void
    getImageData(x: number, y: number, width: number, height: number): { data: Uint8ClampedArray }
  } | null
}

/** Mean absolute difference per channel between two images inside `rect`, decoded by the page. */
async function meanDifference(page: Page, a: Buffer, b: Buffer, rect: Rect): Promise<number> {
  return await page.evaluate(
    async ({ a, b, rect }) => {
      async function pixels(base64: string): Promise<Uint8ClampedArray> {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
        const bitmap = await createImageBitmap(new Blob([bytes]))
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
        const context = canvas.getContext('2d')!
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(rect.x, rect.y, rect.width, rect.height).data
      }
      const [first, second] = await Promise.all([pixels(a), pixels(b)])
      let total = 0
      for (let index = 0; index < first.length; index += 4) {
        for (let channel = 0; channel < 3; channel++) {
          total += Math.abs(first[index + channel]! - second[index + channel]!)
        }
      }
      return total / ((first.length / 4) * 3)
    },
    { a: a.toString('base64'), b: b.toString('base64'), rect },
  )
}

async function turnOnHideFaces(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Additional options' }).click()
  await page.getByRole('checkbox', { name: 'Hide faces' }).check()
}

test('turning Hide faces on loads the detector before any image is added', async ({ page }) => {
  await page.goto('/')
  const detector = page.waitForRequest((request) => /facedetect.*\.wasm/.test(request.url()))
  await turnOnHideFaces(page)
  await detector
  await expect(page.getByRole('radio', { name: 'Blur face' })).toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: 'Hide faces (animated images not supported)', exact: true }),
  ).toBeChecked()
})

test('one photo: Preview finds the faces, and the saved file has them blurred', async ({
  page,
}) => {
  test.slow()
  const dir = scratchDir('hide-faces')
  const original = readFixture('faces', 'crew-group.jpg')
  const source = writeAt(dir, 'crew.jpg', original)

  await page.goto('/')
  await turnOnHideFaces(page)
  await selectFiles(page, [source])

  await expect(page.getByTestId('preview-creating')).toContainText('Finding faces')
  await expect(page.getByTestId('preview-image')).toBeVisible({ timeout: RUN_TIMEOUT })
  await expect(page.getByTestId('preview-no-faces-note')).toHaveCount(0)

  await pressCompress(page)
  await waitForRunFinished(page)
  const delivered = await downloadResult(page)
  expect(delivered.name).toBe('crew.jpg')

  // Re-encoding moves every pixel a little; the blur moves the face's a lot.
  expect(await meanDifference(page, original, delivered.bytes, FACE)).toBeGreaterThan(15)
  expect(await meanDifference(page, original, delivered.bytes, BACKGROUND)).toBeLessThan(5)
})

test('a photo without faces says so in Preview and in the run report', async ({ page }) => {
  test.slow()
  const dir = scratchDir('hide-faces-none')
  const files = [
    // A generated color ramp: unlike a street photo, nothing in it can pass for a face.
    writeAt(dir, 'pattern.png', buildPng(320, 240)),
    writeAt(dir, 'crew.jpg', readFixture('faces', 'crew-group.jpg')),
  ]

  await page.goto('/')
  await turnOnHideFaces(page)
  await selectFiles(page, files)
  await expect(page.getByTestId('gallery-root')).toBeVisible()

  await page.getByTestId('gallery-tile-open').filter({ hasText: 'pattern.png' }).click()
  await expect(page.getByTestId('preview-no-faces-note')).toHaveText('No faces found.', {
    timeout: RUN_TIMEOUT,
  })

  await pressCompress(page)
  await waitForRunFinished(page)
  const report = readZip((await downloadResult(page)).bytes)
    .find((entry) => entry.name === 'image_compression_report.txt')!
    .bytes.toString('utf8')

  expect(report).toContain('\n  Hide faces: "Blur faces"\n')
  // Each note is a `file` line followed by its `note` line; only the pattern carries this one.
  const noFaces = [...report.matchAll(/- file: "([^"]+)"\n {4}note: "[^"\n]*no faces found/g)]
  expect(noFaces.map((match) => match[1])).toEqual(['pattern.png'])
})
