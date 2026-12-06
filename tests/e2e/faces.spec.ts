import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { detectInPage, matchFaces, type Box } from './face-detection'

// The shipped detector (pipeline/stages/faces.ts) against committed public-domain photos, on every
// engine. tests/fixtures/faces/SOURCES.md says where each image came from and how expected.json was
// made.

interface Expectation {
  faces: Box[]
  maxExtra: number
  minIou?: number
}

const EXPECTED = JSON.parse(
  readFileSync(fileURLToPath(new URL('../fixtures/faces/expected.json', import.meta.url)), 'utf8'),
) as Record<string, Expectation>

function fixture(name: string): number[] {
  return Array.from(
    readFileSync(fileURLToPath(new URL(`../fixtures/faces/${name}`, import.meta.url))),
  )
}

// Detection runs every orientation at several sizes; a megapixel photo takes seconds per engine.
test.describe.configure({ timeout: 180_000 })

for (const [name, expected] of Object.entries(EXPECTED)) {
  test(`${name}: finds every labelled face, with at most ${expected.maxExtra} extra`, async ({
    page,
  }) => {
    await page.goto('/')
    const result = await detectInPage(page, fixture(name))
    const { missed, extra } = matchFaces(expected.faces, result.faces, expected.minIou)
    expect(missed).toEqual([])
    expect(extra.length).toBeLessThanOrEqual(expected.maxExtra)
  })
}

test('a group photo turned sideways still has every face found', async ({ page }) => {
  const name = 'crew-group.jpg'
  const expected = EXPECTED[name]
  if (!expected) throw new Error(`${name} missing from expected.json`)

  await page.goto('/')
  const result = await detectInPage(page, fixture(name), { rotation: 90 })
  // Turning clockwise moves a source point (x, y) to (sourceHeight - y, x).
  const sourceHeight = result.width
  const turned = expected.faces.map((face) => ({
    x: sourceHeight - face.y - face.height,
    y: face.x,
    width: face.height,
    height: face.width,
  }))
  const { missed, extra } = matchFaces(turned, result.faces)
  expect(missed).toEqual([])
  expect(extra.length).toBeLessThanOrEqual(expected.maxExtra)
})

test('the detector is fetched only when face detection is first used', async ({ page }) => {
  const urls: string[] = []
  page.on('request', (request) => urls.push(request.url()))
  await page.goto('/')
  await page.waitForLoadState('load')
  expect(urls.some((url) => url.includes('facedetect'))).toBe(false)

  await detectInPage(page, fixture('close-up.jpg'))
  expect(urls.some((url) => url.includes('facedetect') && url.includes('.wasm'))).toBe(true)
})
