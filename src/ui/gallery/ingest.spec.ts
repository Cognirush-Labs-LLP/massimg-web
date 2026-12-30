import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Classification } from '@/domain/classify'
import type { Capabilities } from '@/platform/capability'
import type { FolderSelection } from '@/platform/folder'
import type { SelectedFile } from '@/platform/picker'
import { runtimeLimits } from '@/config/limits'
import { useBatchStore } from '@/stores/batch'
import { useUiStore } from '@/stores/ui'
import { clearSourceFiles, getSourceFile, hasSourceFile } from '@/platform/source-files'

const classifyMock = vi.fn<(bytes: Uint8Array) => Classification>()
vi.mock('@/domain/classify', () => ({ classify: (bytes: Uint8Array) => classifyMock(bytes) }))

const pickFilesMock = vi.fn<() => Promise<SelectedFile[]>>()
vi.mock('@/platform/picker', () => ({ pickFiles: () => pickFilesMock() }))

const pickFolderMock = vi.fn<() => Promise<FolderSelection>>()
const readDroppedFolderMock = vi.fn<(dataTransfer: DataTransfer) => Promise<FolderSelection>>()
vi.mock('@/platform/folder', () => ({
  pickFolder: () => pickFolderMock(),
  readDroppedFolder: (dataTransfer: DataTransfer) => readDroppedFolderMock(dataTransfer),
}))

const DEFAULT_CAPABILITIES: Capabilities = {
  opfs: true,
  folderPicker: true,
  crossOriginIsolated: false,
  heicDecode: true,
  fileShare: false,
}
const getCapabilitiesMock = vi.fn<() => Promise<Capabilities>>()
vi.mock('@/platform/capability', () => ({ getCapabilities: () => getCapabilitiesMock() }))

const writeSourceCopyMock =
  vi.fn<(id: string, file: File, bytes: Uint8Array<ArrayBuffer>) => Promise<File>>()
const storedCopies = new Map<string, File>()
vi.mock('@/platform/source-copies', () => ({
  writeSourceCopy: async (id: string, file: File, bytes: Uint8Array<ArrayBuffer>) => {
    const copy = await writeSourceCopyMock(id, file, bytes)
    storedCopies.set(id, copy)
    return copy
  },
  readSourceCopy: async (id: string) => storedCopies.get(id),
  deleteSourceCopies: async () => {},
}))

// Imported after the mocks above so it picks up the mocked modules.
const {
  addViaFilePicker,
  addViaFolderPicker,
  clearGallery,
  dimensionErrors,
  ingestDrop,
  ingestSelectedFiles,
  removeIngestedImage,
} = await import('./ingest')

function selectedFile(name: string, relativePath: string | null = null): SelectedFile {
  return { file: new File(['x'], name, { type: 'image/jpeg' }), relativePath }
}

// The smallest JPEG header the header reader will size: SOI, then a frame header declaring `width`
// x `height`. Nothing after it is decodable, which is the point — a few bytes claim a huge image.
function jpegDeclaring(width: number, height: number): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    ...new Array<number>(10).fill(0),
  ])
}

// A GIF whose canvas is `side` x `side` and which holds `frames` one-pixel frames.
function gifWithFrames(side: number, frames: number): Uint8Array<ArrayBuffer> {
  const frame = [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0x02, 0x02, 0x44, 0x01, 0x00]
  return Uint8Array.from([
    ...Array.from('GIF89a', (c) => c.charCodeAt(0)),
    side & 0xff,
    side >> 8,
    side & 0xff,
    side >> 8,
    0x80,
    0,
    0,
    0,
    0,
    0,
    255,
    255,
    255,
    ...new Array<number>(frames).fill(0).flatMap(() => frame),
    0x3b,
  ])
}

const originalMaximumFileBytes = runtimeLimits.maximumFileBytes
const originalMaximumBatchFiles = runtimeLimits.maximumBatchFiles

beforeEach(() => {
  setActivePinia(createPinia())
  classifyMock.mockReset()
  pickFilesMock.mockReset()
  pickFolderMock.mockReset()
  readDroppedFolderMock.mockReset()
  getCapabilitiesMock.mockReset()
  getCapabilitiesMock.mockResolvedValue(DEFAULT_CAPABILITIES)
  dimensionErrors.clear()
  clearSourceFiles()
  writeSourceCopyMock.mockReset()
  storedCopies.clear()
  writeSourceCopyMock.mockImplementation(
    async (_id, file, bytes) =>
      new File([bytes], file.name, { type: file.type, lastModified: file.lastModified }),
  )
})

afterEach(() => {
  runtimeLimits.maximumFileBytes = originalMaximumFileBytes
  runtimeLimits.maximumBatchFiles = originalMaximumBatchFiles
})

describe('ingestSelectedFiles', () => {
  it('adds only classify()-supported files, preserving selection order (R-I3, R-G5)', async () => {
    let call = 0
    classifyMock.mockImplementation(() => {
      call += 1
      return call % 2 === 1
        ? { class: 'supported', format: 'jpeg', isAnimated: false }
        : { class: 'not-image' }
    })

    const files = [selectedFile('a.jpg'), selectedFile('b.bin'), selectedFile('c.jpg')]
    await ingestSelectedFiles(files)

    const batch = useBatchStore()
    expect(batch.images.map((image) => image.name)).toEqual(['a.jpg', 'c.jpg'])
  })

  it('builds each record with width/height pending at 0 and stores the source file', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'png', isAnimated: true })
    const file = selectedFile('animated.png', 'folder/animated.png')

    await ingestSelectedFiles([file])

    const batch = useBatchStore()
    const record = batch.images[0]
    expect(record).toMatchObject({
      name: 'animated.png',
      relativePath: 'folder/animated.png',
      sourceFormat: 'png',
      isAnimated: true,
      width: 0,
      height: 0,
      frameCount: null,
      hasTransparency: null,
      edit: null,
      status: 'ready',
      failure: null,
      skipReason: null,
    })
    expect(record?.id).toBeTruthy()
    expect(hasSourceFile(record!.id)).toBe(true)
    const copy = await getSourceFile(record!.id)
    expect(copy).not.toBe(file.file)
    expect(copy?.name).toBe(file.file.name)
    expect(copy?.size).toBe(file.file.size)
  })

  it('preserves the first read without rereading the picker reference', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const bytes = jpegDeclaring(20, 30)
    const file = new File([bytes], 'photo.jpg', { type: 'image/jpeg' })
    const read = vi.spyOn(file, 'arrayBuffer')
    read
      .mockResolvedValueOnce(bytes.buffer)
      .mockRejectedValue(new DOMException('', 'NotReadableError'))

    await ingestSelectedFiles([{ file, relativePath: null }])

    const record = useBatchStore().images[0]!
    expect(read).toHaveBeenCalledOnce()
    const copy = await getSourceFile(record.id)
    expect(new Uint8Array(await copy!.arrayBuffer())).toEqual(bytes)
  })

  it('reports a picker read failure and continues importing the other images', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const failed = selectedFile('lost.jpg')
    vi.spyOn(failed.file, 'arrayBuffer').mockRejectedValue(new DOMException('', 'NotReadableError'))

    const summary = await ingestSelectedFiles([failed, selectedFile('good.jpg')])

    expect(summary.addedCount).toBe(1)
    expect(summary.rejections).toMatchObject([
      { name: 'lost.jpg', reason: { kind: 'source-unreadable' } },
    ])
    expect(useBatchStore().images.map((image) => image.name)).toEqual(['good.jpg'])
  })

  it('reports storage failure without accepting an unsafe source reference', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    writeSourceCopyMock.mockRejectedValueOnce(new DOMException('Full', 'QuotaExceededError'))

    const summary = await ingestSelectedFiles([selectedFile('full.jpg'), selectedFile('good.jpg')])

    expect(summary.addedCount).toBe(1)
    expect(summary.rejections).toMatchObject([
      { name: 'full.jpg', reason: { kind: 'source-storage-unavailable' } },
    ])
    expect(useBatchStore().images.map((image) => image.name)).toEqual(['good.jpg'])
  })

  it('does not repopulate a cleared batch when a source copy completes', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    writeSourceCopyMock.mockImplementationOnce(async (_id, file, bytes) => {
      clearGallery()
      return new File([bytes], file.name)
    })

    await ingestSelectedFiles([selectedFile('a.jpg'), selectedFile('b.jpg')])

    expect(useBatchStore().images).toHaveLength(0)
    expect(writeSourceCopyMock).toHaveBeenCalledOnce()
  })

  it('does nothing for an empty selection', async () => {
    await ingestSelectedFiles([])
    expect(useBatchStore().images).toHaveLength(0)
    expect(classifyMock).not.toHaveBeenCalled()
  })

  it('auto-switches to list view for a one-shot selection over the threshold, even though it is flushed to the store in chunks (R-G8)', async () => {
    // FLUSH_CHUNK_SIZE (25) is well under maximumThumbnails (100, the default R-G8 threshold) —
    // a batch this size crosses the threshold only once every chunk has landed, not within the
    // first one, which is exactly what this test is guarding.
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const files = Array.from({ length: 150 }, (_, i) => selectedFile(`img-${i}.jpg`))

    await ingestSelectedFiles(files)

    expect(useBatchStore().images).toHaveLength(150)
    expect(useUiStore().galleryView).toBe('list')
  })

  it('stays on grid view for a one-shot selection under the threshold (sanity check)', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const files = Array.from({ length: 10 }, (_, i) => selectedFile(`img-${i}.jpg`))

    await ingestSelectedFiles(files)

    expect(useUiStore().galleryView).toBe('grid')
  })

  it('does not override a view the user already picked by hand mid-selection', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    useUiStore().setGalleryView('grid')
    const files = Array.from({ length: 150 }, (_, i) => selectedFile(`img-${i}.jpg`))

    await ingestSelectedFiles(files)

    expect(useUiStore().galleryView).toBe('grid')
  })
})

describe('addViaFilePicker / addViaFolderPicker', () => {
  it('ingests whatever the file picker returns', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFilesMock.mockResolvedValue([selectedFile('picked.jpg')])

    await addViaFilePicker()

    expect(useBatchStore().images.map((image) => image.name)).toEqual(['picked.jpg'])
  })

  it('ingests the folder picker files on success', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFolderMock.mockResolvedValue({ ok: true, files: [selectedFile('a.jpg', 'root/a.jpg')] })

    await addViaFolderPicker()

    expect(useBatchStore().images.map((image) => image.name)).toEqual(['a.jpg'])
  })

  it('adds nothing when the folder picker reports a cap breach, and records it as a rejection (R-I30)', async () => {
    pickFolderMock.mockResolvedValue({
      ok: false,
      reason: 'file-count-exceeded',
      actual: 3000,
      cap: 2000,
    })

    await addViaFolderPicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(classifyMock).not.toHaveBeenCalled()
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({
        name: null,
        reason: { kind: 'folder-file-count-exceeded', actual: 3000, cap: 2000 },
      }),
    ])
  })

  it('reports a folder depth breach distinctly from a file-count breach (R-I30)', async () => {
    pickFolderMock.mockResolvedValue({ ok: false, reason: 'depth-exceeded', actual: 40, cap: 32 })

    await addViaFolderPicker()

    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({
        name: null,
        reason: { kind: 'folder-depth-exceeded', actual: 40, cap: 32 },
      }),
    ])
  })
})

describe('selection-time rejections (T39)', () => {
  it('names an unhandled file in the rejection list and still adds the rest of the selection (R-I2, R-I3)', async () => {
    classifyMock.mockImplementation((bytes) => {
      const name = new TextDecoder().decode(bytes)
      return name === 'bad.psd'
        ? { class: 'unhandled', reason: 'psd' }
        : { class: 'supported', format: 'jpeg', isAnimated: false }
    })
    // classify() is mocked, so its input doesn't matter for real decoding — stash the filename in
    // the file's own bytes so the mock above can tell the two apart.
    const psd: SelectedFile = { file: new File(['bad.psd'], 'bad.psd'), relativePath: null }
    const jpg = selectedFile('good.jpg')
    pickFilesMock.mockResolvedValue([psd, jpg])

    await addViaFilePicker()

    const batch = useBatchStore()
    expect(batch.images.map((image) => image.name)).toEqual(['good.jpg'])
    expect(batch.rejections).toEqual([
      expect.objectContaining({ name: 'bad.psd', reason: { kind: 'unhandled', reason: 'psd' } }),
    ])
  })

  it('rejects animated AVIF as a named unhandled entry (R-F8)', async () => {
    classifyMock.mockReturnValue({ class: 'unhandled', reason: 'animated-avif' })
    pickFilesMock.mockResolvedValue([selectedFile('clip.avif')])

    await addViaFilePicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({
        name: 'clip.avif',
        reason: { kind: 'unhandled', reason: 'animated-avif' },
      }),
    ])
  })

  it('does not silently list an ordinary non-image file (R-I2 third class)', async () => {
    classifyMock.mockReturnValue({ class: 'not-image' })

    await ingestSelectedFiles([selectedFile('notes.txt')])

    const batch = useBatchStore()
    expect(batch.images).toHaveLength(0)
    expect(batch.rejections).toHaveLength(0)
  })

  it('rejects a HEIC file only when the decoder capability is unavailable, otherwise adds it', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'heic', isAnimated: false })

    getCapabilitiesMock.mockResolvedValue({ ...DEFAULT_CAPABILITIES, heicDecode: false })
    pickFilesMock.mockResolvedValue([selectedFile('photo.heic')])
    await addViaFilePicker()
    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({ name: 'photo.heic', reason: { kind: 'heic-decoder-unavailable' } }),
    ])

    useBatchStore().clearAll()
    getCapabilitiesMock.mockResolvedValue({ ...DEFAULT_CAPABILITIES, heicDecode: true })
    pickFilesMock.mockResolvedValue([selectedFile('photo.heic')])
    await addViaFilePicker()
    expect(useBatchStore().images.map((image) => image.name)).toEqual(['photo.heic'])
  })

  it('rejects a file over the byte-size cap, naming the actual size and the cap', async () => {
    runtimeLimits.maximumFileBytes = 5
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const big: SelectedFile = {
      file: new File(['123456789'], 'big.jpg'), // 9 bytes, over the 5-byte test cap
      relativePath: null,
    }
    pickFilesMock.mockResolvedValue([big])

    await addViaFilePicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({
        name: 'big.jpg',
        reason: { kind: 'file-too-large', actualBytes: 9, capBytes: 5 },
      }),
    ])
  })

  it('reads only a prefix of a file over the size cap, so a huge file is never pulled into memory', async () => {
    runtimeLimits.maximumFileBytes = 100
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const file = new File([new Uint8Array(5000)], 'huge.jpg')
    const arrayBuffer = vi.spyOn(file, 'arrayBuffer')
    const slice = vi.spyOn(file, 'slice')
    pickFilesMock.mockResolvedValue([{ file, relativePath: null }])

    await addViaFilePicker()

    expect(arrayBuffer).not.toHaveBeenCalled()
    expect(slice).toHaveBeenCalledWith(0, 64 * 1024)
    expect(useBatchStore().rejections[0]?.reason).toMatchObject({ kind: 'file-too-large' })
  })

  it('rejects an image whose own header declares more pixels than the device can hold, naming both figures', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFilesMock.mockResolvedValue([
      { file: new File([jpegDeclaring(60000, 60000)], 'bomb.jpg'), relativePath: null },
    ])

    await addViaFilePicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({
        name: 'bomb.jpg',
        reason: {
          kind: 'image-too-large',
          width: 60000,
          height: 60000,
          capPixels: expect.any(Number),
        },
      }),
    ])
  })

  it('rejects an animation with too many frames, from its header alone', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'gif', isAnimated: true })
    pickFilesMock.mockResolvedValue([
      { file: new File([gifWithFrames(10, 600)], 'loop.gif'), relativePath: null },
    ])

    await addViaFilePicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections[0]?.reason).toMatchObject({
      kind: 'animation-too-large',
      frames: 600,
      width: 10,
      height: 10,
    })
  })

  it('records the size the header gave, so a tile need not wait for the background probe', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFilesMock.mockResolvedValue([
      { file: new File([jpegDeclaring(4000, 3000)], 'ok.jpg'), relativePath: null },
    ])

    await addViaFilePicker()

    expect(useBatchStore().images[0]).toMatchObject({ width: 4000, height: 3000, frameCount: null })
  })

  it('keeps the size the probe reports while later files are still being stored', async () => {
    class InstantProbe extends EventTarget {
      postMessage({ token, id }: { token: number; id: string }): void {
        const data = { token, id, ok: true, size: { width: 800, height: 600 } }
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })))
      }
      terminate(): void {}
    }
    vi.stubGlobal('Worker', InstantProbe)
    classifyMock.mockReturnValue({ class: 'supported', format: 'raw', isAnimated: false })
    writeSourceCopyMock.mockImplementation(async (_id, file) => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return file
    })

    await ingestSelectedFiles(['a.nef', 'b.nef', 'c.nef'].map((name) => selectedFile(name)))
    await vi.waitFor(() => {
      expect(useBatchStore().images.map(({ width }) => width)).toEqual([800, 800, 800])
    })

    clearGallery()
    vi.unstubAllGlobals()
  })

  it('records the frame count of an animation that is within the caps', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'gif', isAnimated: true })
    pickFilesMock.mockResolvedValue([
      { file: new File([gifWithFrames(10, 6)], 'ok.gif'), relativePath: null },
    ])

    await addViaFilePicker()

    expect(useBatchStore().images[0]).toMatchObject({ width: 10, height: 10, frameCount: 6 })
  })

  it('does not reject a file whose header it cannot read; it is left to the decoder', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFilesMock.mockResolvedValue([
      { file: new File([new Uint8Array(40).fill(7)], 'odd.jpg'), relativePath: null },
    ])

    await addViaFilePicker()

    expect(useBatchStore().rejections).toEqual([])
    expect(useBatchStore().images[0]).toMatchObject({ name: 'odd.jpg', width: 0, height: 0 })
  })

  it('accepts images up to the batch-count cap and summarizes the remainder in one entry', async () => {
    runtimeLimits.maximumBatchFiles = 2
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const files = [selectedFile('a.jpg'), selectedFile('b.jpg'), selectedFile('c.jpg')]
    pickFilesMock.mockResolvedValue(files)

    await addViaFilePicker()

    const batch = useBatchStore()
    expect(batch.images.map((image) => image.name)).toEqual(['a.jpg', 'b.jpg'])
    expect(batch.rejections).toEqual([
      expect.objectContaining({
        name: null,
        reason: { kind: 'batch-count-exceeded', cap: 2 },
      }),
    ])
  })

  it('reports a folder yielding zero supported images plainly (R-I29)', async () => {
    classifyMock.mockReturnValue({ class: 'not-image' })
    pickFolderMock.mockResolvedValue({
      ok: true,
      files: [selectedFile('readme.txt', 'empty/readme.txt')],
    })

    await addViaFolderPicker()

    expect(useBatchStore().images).toHaveLength(0)
    expect(useBatchStore().rejections).toEqual([
      expect.objectContaining({ name: null, reason: { kind: 'folder-empty' } }),
    ])
  })

  it('does not report folder-empty when the folder yielded at least one image', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    pickFolderMock.mockResolvedValue({ ok: true, files: [selectedFile('a.jpg', 'root/a.jpg')] })

    await addViaFolderPicker()

    expect(useBatchStore().rejections).toHaveLength(0)
  })

  it('replaces the rejection list on each new selection action rather than accumulating', async () => {
    classifyMock.mockReturnValue({ class: 'unhandled', reason: 'ico' })
    const first = await ingestSelectedFiles([selectedFile('one.ico')])
    useBatchStore().setRejections(first.rejections)
    expect(useBatchStore().rejections).toHaveLength(1)

    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    const { rejections } = await ingestSelectedFiles([selectedFile('fine.jpg')])
    useBatchStore().setRejections(rejections)

    expect(useBatchStore().rejections).toHaveLength(0)
  })

  it('produces the same classification outcome for the same file via picker, folder picker, and drop', async () => {
    classifyMock.mockReturnValue({ class: 'unhandled', reason: 'svg' })

    pickFilesMock.mockResolvedValue([selectedFile('icon.svg')])
    await addViaFilePicker()
    const viaPicker = useBatchStore().rejections

    useBatchStore().clearAll()
    pickFolderMock.mockResolvedValue({ ok: true, files: [selectedFile('icon.svg', 'd/icon.svg')] })
    await addViaFolderPicker()
    const viaFolder = useBatchStore().rejections

    useBatchStore().clearAll()
    readDroppedFolderMock.mockResolvedValue({ ok: true, files: [selectedFile('icon.svg')] })
    await ingestDrop({} as DataTransfer)
    const viaDrop = useBatchStore().rejections

    for (const list of [viaPicker, viaFolder, viaDrop]) {
      expect(list).toEqual([
        expect.objectContaining({ reason: { kind: 'unhandled', reason: 'svg' } }),
      ])
    }
  })
})

describe('ingestDrop', () => {
  it('routes every drop through readDroppedFolder, which already handles loose files too', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    readDroppedFolderMock.mockResolvedValue({ ok: true, files: [selectedFile('dropped.jpg')] })

    const dataTransfer = {} as DataTransfer
    await ingestDrop(dataTransfer)

    expect(readDroppedFolderMock).toHaveBeenCalledWith(dataTransfer)
    expect(useBatchStore().images.map((image) => image.name)).toEqual(['dropped.jpg'])
  })
})

describe('clearGallery', () => {
  it('empties the batch and releases every source file', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    await ingestSelectedFiles([selectedFile('a.jpg'), selectedFile('b.jpg')])
    const batch = useBatchStore()
    const ids = batch.images.map((image) => image.id)
    expect(ids.every((id) => hasSourceFile(id))).toBe(true)

    clearGallery()

    expect(batch.images).toHaveLength(0)
    expect(ids.some((id) => hasSourceFile(id))).toBe(false)
  })
})

describe('removeIngestedImage', () => {
  it('removes one image from the batch and releases only its source file', async () => {
    classifyMock.mockReturnValue({ class: 'supported', format: 'jpeg', isAnimated: false })
    await ingestSelectedFiles([selectedFile('a.jpg'), selectedFile('b.jpg')])
    const batch = useBatchStore()
    const [first, second] = batch.images.map((image) => image.id)

    removeIngestedImage(first!)

    expect(batch.images.map((image) => image.id)).toEqual([second])
    expect(hasSourceFile(first!)).toBe(false)
    expect(hasSourceFile(second!)).toBe(true)
  })
})
