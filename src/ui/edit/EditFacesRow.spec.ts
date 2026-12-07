import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { ImageId, ImageRecord, NormalisedRect } from '@/domain/types'
import { imageRecordFixture } from '@/domain/types.fixtures'
import { useBatchStore } from '@/stores/batch'
import { useEditDraftStore } from '@/stores/edit-draft'
import { useUiStore } from '@/stores/ui'

const pool = { resume: vi.fn(), cancel: vi.fn() }
vi.mock('@/ui/preview/preview-pool', () => ({ getPreviewPool: () => pool }))

const ensureFaces = vi.fn()
vi.mock('@/ui/faces/faces-service', () => ({
  ensureFaces: (...args: unknown[]) => ensureFaces(...args),
}))

vi.mock('@/platform/source-files', () => ({
  getSourceFile: async () => new File([new Uint8Array([7, 8, 9])], 'photo.jpg'),
}))

const EditFacesRow = (await import('./EditFacesRow.vue')).default

const BOX: NormalisedRect = { x: 0.1, y: 0.1, width: 0.2, height: 0.2 }

function seed(faces?: NormalisedRect[]): ImageId {
  const image: ImageRecord = { ...imageRecordFixture, edit: null, ...(faces ? { faces } : {}) }
  useBatchStore().addImages([image])
  useUiStore().openEdit(image.id)
  useEditDraftStore().initFor(image, { width: 400, height: 400 })
  return image.id
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('EditFacesRow', () => {
  it('counts the faces to hide, and Add face and Done switch draw mode on and off', async () => {
    const imageId = seed([BOX, BOX])
    const wrapper = mount(EditFacesRow, { props: { imageId } })
    const draft = useEditDraftStore()

    expect(wrapper.get('[data-testid="edit-faces-status"]').text()).toBe('Faces to hide: 2')
    await wrapper.get('[data-testid="edit-faces-add"]').trigger('click')
    expect(draft.addingFace).toBe(true)
    expect(wrapper.get('[data-testid="edit-faces-status"]').text()).toBe(
      'Drag over a face to hide it',
    )

    await wrapper.get('[data-testid="edit-faces-done"]').trigger('click')
    expect(draft.addingFace).toBe(false)
    expect(ensureFaces).not.toHaveBeenCalled()
  })

  it('scans an image Preview had not finished scanning, in a resumed Preview pool', async () => {
    let finish: (boxes: NormalisedRect[]) => void = () => undefined
    ensureFaces.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const imageId = seed()
    const wrapper = mount(EditFacesRow, { props: { imageId } })
    await flushPromises()

    expect(wrapper.get('[data-testid="edit-faces-status"]').text()).toBe('Finding faces…')
    expect(wrapper.get('[data-testid="edit-faces-add"]').attributes('disabled')).toBeDefined()
    expect(pool.resume).toHaveBeenCalled()
    expect(ensureFaces).toHaveBeenCalledWith(imageId, new Uint8Array([7, 8, 9]), pool)

    // `ensureFaces` stores what it finds on the image, which is where the row reads it from.
    useBatchStore().updateImage(imageId, { faces: [BOX] })
    finish([BOX])
    await flushPromises()
    expect(wrapper.get('[data-testid="edit-faces-status"]').text()).toBe('Faces to hide: 1')

    wrapper.unmount()
    expect(pool.cancel).toHaveBeenCalled()
  })

  it('hides itself when the scan cannot complete', async () => {
    ensureFaces.mockResolvedValue(null)
    const wrapper = mount(EditFacesRow, { props: { imageId: seed() } })
    await flushPromises()

    expect(wrapper.find('[data-testid="edit-faces-row"]').exists()).toBe(false)
  })
})
