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

// crew-group.jpg's width, to map its pixels onto Edit's drawn image.
const CREW_WIDTH = 819

interface Point {
  x: number
  y: number
}

/** A source pixel of the image shown, unrotated, in Edit, as a page point. */
async function onEditImage(page: Page, source: Point): Promise<Point> {
  const box = (await page.getByTestId('edit-frame-image').boundingBox())!
  const scale = box.width / CREW_WIDTH
  return { x: box.x + source.x * scale, y: box.y + source.y * scale }
}

/** Opens crew.jpg in Edit once its faces are known, with `others` added to the batch too. */
async function openEditWithFaces(
  page: Page,
  name: string,
  options: { smiley?: boolean; others?: [string, Buffer][] } = {},
): Promise<void> {
  const dir = scratchDir(name)
  const others = options.others ?? []
  await page.goto('/')
  await turnOnHideFaces(page)
  if (options.smiley) await page.getByRole('radio', { name: 'Draw smiley' }).check()
  await selectFiles(page, [
    writeAt(dir, 'crew.jpg', readFixture('faces', 'crew-group.jpg')),
    ...others.map(([file, bytes]) => writeAt(dir, file, bytes)),
  ])
  if (others.length > 0) {
    await page.getByTestId('gallery-tile-open').filter({ hasText: 'crew.jpg' }).click()
  }
  await expect(page.getByTestId('preview-image')).toBeVisible({ timeout: RUN_TIMEOUT })
  await page.getByTestId('preview-edit').click()
  await expect(page.getByTestId('edit-faces-status')).toContainText('Faces to hide:')
}

test('Edit: a removed face is left as it is, and a face drawn by hand is hidden', async ({
  page,
}) => {
  test.slow()
  const original = readFixture('faces', 'crew-group.jpg')
  // The smiley rather than the blur: blurring the plain background patch would change it too
  // little to tell from re-encoding.
  await openEditWithFaces(page, 'hide-faces-edit', { smiley: true })

  // Remove the face over FACE's center.
  const center = await onEditImage(page, {
    x: FACE.x + FACE.width / 2,
    y: FACE.y + FACE.height / 2,
  })
  const ellipses = page.getByTestId('edit-face')
  const count = await ellipses.count()
  let over = -1
  for (let index = 0; index < count; index++) {
    const box = (await ellipses.nth(index).boundingBox())!
    const inside =
      center.x > box.x &&
      center.x < box.x + box.width &&
      center.y > box.y &&
      center.y < box.y + box.height
    if (inside) over = index
  }
  expect(over).toBeGreaterThanOrEqual(0)
  await page.getByTestId('edit-face-remove').nth(over).click()
  await expect(ellipses).toHaveCount(count - 1)

  // Draw a face whose ellipse takes in the whole BACKGROUND patch.
  await page.getByTestId('edit-faces-add').click()
  const from = await onEditImage(page, { x: 0, y: 0 })
  const to = await onEditImage(page, { x: 120, y: 120 })
  await page.mouse.move(from.x + 1, from.y + 1)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
  await expect(ellipses).toHaveCount(count)
  // Escape while drawing only stops drawing; Edit, and the face just drawn, stay.
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('edit-faces-add')).toBeVisible()
  await expect(ellipses).toHaveCount(count)
  await page.getByTestId('edit-apply').click()

  await expect(page.getByTestId('preview-image')).toBeVisible({ timeout: RUN_TIMEOUT })
  await pressCompress(page)
  await waitForRunFinished(page)
  const delivered = await downloadResult(page)

  expect(await meanDifference(page, original, delivered.bytes, FACE)).toBeLessThan(8)
  expect(await meanDifference(page, original, delivered.bytes, BACKGROUND)).toBeGreaterThan(40)
})

test('Edit: with every face removed, nothing says no faces were found', async ({ page }) => {
  test.slow()
  await openEditWithFaces(page, 'hide-faces-edit-none', {
    others: [['pattern.png', buildPng(320, 240)]],
  })

  const removes = page.getByTestId('edit-face-remove')
  while ((await removes.count()) > 0) await removes.first().click()
  await expect(page.getByTestId('edit-faces-status')).toHaveText('Faces to hide: 0')
  await page.getByTestId('edit-apply').click()

  await expect(page.getByTestId('preview-image')).toBeVisible({ timeout: RUN_TIMEOUT })
  await expect(page.getByTestId('preview-no-faces-note')).toHaveCount(0)

  await pressCompress(page)
  await waitForRunFinished(page)
  const report = readZip((await downloadResult(page)).bytes)
    .find((entry) => entry.name === 'image_compression_report.txt')!
    .bytes.toString('utf8')
  // The pattern was scanned and had none; crew.jpg's faces were removed on purpose.
  const noFaces = [...report.matchAll(/- file: "([^"]+)"\n {4}note: "[^"\n]*no faces found/g)]
  expect(noFaces.map((match) => match[1])).toEqual(['pattern.png'])
})
