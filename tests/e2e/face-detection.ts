// Shared by faces.spec.ts and faces-private.spec.ts: decodes an image inside the page and runs the
// shipped detector on it. Not a spec file itself.

import type { Page } from '@playwright/test'

export const FACES_MODULE_PATH = '/src/pipeline/stages/faces.ts'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface DetectedBox extends Box {
  score: number
}

export interface Detection {
  width: number
  height: number
  faces: DetectedBox[]
  /** PNG with the boxes drawn, base64-encoded, when asked for. */
  annotated: string | null
  /** Time spent inside `detectFaces`. */
  detectMs: number
}

// The browser APIs the page callback uses, declared minimally because tests/e2e compiles under
// tsconfig.node.json and has no DOM lib.
interface Canvas2d {
  translate(x: number, y: number): void
  rotate(angle: number): void
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
  drawImage(image: unknown, x: number, y: number): void
  getImageData(x: number, y: number, width: number, height: number): { data: Uint8ClampedArray }
  strokeRect(x: number, y: number, width: number, height: number): void
  strokeStyle: string
  lineWidth: number
}
declare const OffscreenCanvas: new (
  width: number,
  height: number,
) => {
  getContext(id: '2d'): Canvas2d | null
  convertToBlob(options: { type: string }): Promise<unknown>
}
declare const Blob: new (parts: unknown[]) => unknown
declare function createImageBitmap(source: unknown): Promise<{ width: number; height: number }>
declare const FileReader: new () => {
  result: unknown
  onload: (() => void) | null
  readAsDataURL(blob: unknown): void
}
declare const performance: { now(): number }

/**
 * `rotation: 90` turns the decoded image clockwise before detection, to stand in for a photo saved
 * sideways with no orientation tag.
 */
export function detectInPage(
  page: Page,
  bytes: number[],
  options: { rotation?: 0 | 90; annotate?: boolean } = {},
): Promise<Detection> {
  return page.evaluate(
    async ({ modulePath, bytes, rotation, annotate }) => {
      const { detectFaces } = await import(/* @vite-ignore */ modulePath)
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
      const turned = rotation === 90
      const width = turned ? bitmap.height : bitmap.width
      const height = turned ? bitmap.width : bitmap.height
      const canvas = new OffscreenCanvas(width, height)
      const context = canvas.getContext('2d')
      if (!context) throw new Error('no 2d context')
      if (turned) {
        context.translate(width, 0)
        context.rotate(Math.PI / 2)
      }
      context.drawImage(bitmap, 0, 0)
      context.setTransform(1, 0, 0, 1, 0, 0)
      const { data } = context.getImageData(0, 0, width, height)

      const started = performance.now()
      const found = (await detectFaces({ data, width, height })) as DetectedBox[]
      const detectMs = Math.round(performance.now() - started)
      const faces = found.map(({ x, y, width, height, score }) => ({ x, y, width, height, score }))

      // Base64 rather than an array of numbers: a large PNG as a JSON number array takes tens of
      // seconds to cross from the page to the test.
      let annotated: string | null = null
      if (annotate) {
        context.lineWidth = Math.max(2, Math.round(width / 300))
        for (const face of faces) {
          context.strokeStyle = face.score >= 70 ? '#00ff00' : '#ffa500'
          context.strokeRect(face.x, face.y, face.width, face.height)
        }
        const png = await canvas.convertToBlob({ type: 'image/png' })
        annotated = await new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
          reader.readAsDataURL(png)
        })
      }
      return { width, height, faces, annotated, detectMs }
    },
    {
      modulePath: FACES_MODULE_PATH,
      bytes,
      rotation: options.rotation ?? 0,
      annotate: !!options.annotate,
    },
  )
}

export function iou(a: Box, b: Box): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  if (width <= 0 || height <= 0) return 0
  const shared = width * height
  return shared / (a.width * a.height + b.width * b.height - shared)
}

/** Pairs each expected face with the detection overlapping it most, at `minIou` or more. */
export function matchFaces(
  expected: readonly Box[],
  found: readonly Box[],
  minIou = 0.3,
): { missed: Box[]; extra: Box[] } {
  const unused = [...found]
  const missed: Box[] = []
  for (const face of expected) {
    let best = -1
    let bestIou = minIou
    unused.forEach((candidate, index) => {
      const overlap = iou(face, candidate)
      if (overlap >= bestIou) {
        best = index
        bestIou = overlap
      }
    })
    if (best === -1) missed.push(face)
    else unused.splice(best, 1)
  }
  return { missed, extra: unused }
}
