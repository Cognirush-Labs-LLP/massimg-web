import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { detectInPage, matchFaces, type Box } from './face-detection'

// Runs the detector over a labelled photo set that cannot be committed (it holds real people,
// including children). Skipped unless FACE_TEST_DIR names a folder holding the images and an
// expected.json of the form { "files": { "<name>": { "minFaces": <number | null>, "mustFind"?: [box] } } },
// boxes in source pixels. A count alone cannot catch a real face swapped for a false hit, so faces
// that once regressed are pinned by box.
// Annotated results are written to test-results/faces-private/, which git ignores.

const directory = process.env.FACE_TEST_DIR

interface Expected {
  files: Record<string, { minFaces: number | null; mustFind?: Box[] }>
}

test.skip(!directory, 'FACE_TEST_DIR is not set')

test('detects at least the labelled number of faces in the private set', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for the private set')
  test.setTimeout(30 * 60_000)

  const root = directory ?? ''
  const expected = JSON.parse(readFileSync(join(root, 'expected.json'), 'utf8')) as Expected
  const output = join('test-results', 'faces-private')
  mkdirSync(output, { recursive: true })
  await page.goto('/')

  const shortfalls: string[] = []
  for (const [name, { minFaces, mustFind }] of Object.entries(expected.files)) {
    const result = await detectInPage(page, Array.from(readFileSync(join(root, name))), {
      annotate: true,
    })
    writeFileSync(join(output, `${name}.png`), Buffer.from(result.annotated ?? '', 'base64'))
    const count = result.faces.length
    console.log(
      `${name.padEnd(20)} ${result.width}x${result.height} found ${count}` +
        ` (min ${minFaces ?? '-'}), detection ${result.detectMs} ms`,
    )
    if (minFaces !== null && count < minFaces) {
      shortfalls.push(`${name}: found ${count}, expected at least ${minFaces}`)
    }
    const { missed } = matchFaces(mustFind ?? [], result.faces)
    if (missed.length > 0) {
      shortfalls.push(`${name}: missed ${JSON.stringify(missed)}`)
    }
  }

  expect(shortfalls).toEqual([])
})
