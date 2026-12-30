import { readdirSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'

// Opens every camera RAW file in a private photo collection that cannot be committed. Skipped
// unless PHOTO_FIXTURES_DIR names its folder. A RAW file holds small pictures beside the photo, and
// opening one of those is the failure this guards against; each camera maker nests them differently,
// so generated fixtures cannot stand in for real files.

const directory = process.env.PHOTO_FIXTURES_DIR ?? ''
const PAGES = 3
const MAXIMUM_BYTES = 100_000_000

const EXTENSIONS = new Set(
  '.arw .cr2 .cr3 .crw .dcr .dng .erf .kdc .mef .mos .mrw .nef .nrw .orf .pef .raf .rw2 .srw'.split(
    ' ',
  ),
)

test.skip(!directory, 'PHOTO_FIXTURES_DIR is not set')

test('no RAW photo opens much smaller than the sensor recorded it', async ({
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'one engine is enough for the private collection')
  test.setTimeout(30 * 60_000)

  const files = readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => EXTENSIONS.has(extname(file).toLowerCase()))
    .filter((file) => statSync(join(directory, file)).size <= MAXIMUM_BYTES)
  expect(files.length).toBeGreaterThan(0)

  const queue = [...files]
  const problems: string[] = []
  const counts: Record<string, number> = {}

  await Promise.all(
    Array.from({ length: PAGES }, async () => {
      const page = await context.newPage()
      await page.goto('/')
      await page.evaluate(async () => {
        const document = (globalThis as unknown as { document: { body: { innerHTML: string } } })
          .document
        document.body.innerHTML = '<input type="file" id="raw">'
      })
      for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        // Through a file input: a large file as a plain argument would be copied as text.
        await page.setInputFiles('#raw', join(directory, file))
        const outcome = await page.evaluate(
          async ({ paths, limitsPath }) => {
            const [classify, loader, raw, decode, limits] = await Promise.all(
              [...paths, limitsPath].map((path) => import(/* @vite-ignore */ path)),
            )
            loader.configureCodecLimits(limits.runtimeLimits.desktopCodec)
            const { document } = globalThis as unknown as {
              document: { querySelector(s: string): { files: Blob[] } }
            }
            const source = new Uint8Array(
              await document.querySelector('#raw').files[0]!.arrayBuffer(),
            )
            if (classify.classify(source).class !== 'supported') return { kind: 'not accepted' }

            const magick = await loader.ensureImageMagick()
            const settings = new magick.MagickReadSettings()
            settings.format = magick.MagickFormat.Dng
            const header = magick.MagickImage.create()
            try {
              header.ping(source, settings)
            } catch {
              return { kind: 'not RAW inside' }
            }
            const sensorPixels = header.width * header.height
            header.dispose()

            try {
              const listed = await raw.readSourceSize(source)
              const frame = await decode.decodeFrame(source)
              return {
                kind: 'opened',
                share: (frame.width * frame.height) / sensorPixels,
                size: `${frame.width}x${frame.height}, listed as ${listed.width}x${listed.height}`,
              }
            } catch (error) {
              const { name, message } = error as Error
              return name === 'RawTooLargeError'
                ? { kind: 'too large' }
                : { kind: 'failed', message }
            }
          },
          {
            paths: [
              '/src/domain/classify.ts',
              '/src/pipeline/codecs/loader.ts',
              '/src/pipeline/codecs/raw.ts',
              '/src/pipeline/stages/decode.ts',
            ],
            limitsPath: '/src/config/limits.ts',
          },
        )
        counts[outcome.kind] = (counts[outcome.kind] ?? 0) + 1
        if (outcome.kind === 'not RAW inside') console.log(outcome.kind, file)
        // Sensors with diagonal pixels record twice the pixels of their photo, hence not 0.9.
        if (outcome.kind === 'failed' || (outcome.share ?? 1) < 0.45) {
          problems.push(`${file}: ${JSON.stringify(outcome)}`)
        }
      }
    }),
  )

  console.log(files.length, 'files:', counts)
  expect(problems).toEqual([])
})
