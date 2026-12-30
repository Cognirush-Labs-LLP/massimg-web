import { beforeEach, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { imageRecordFixture } from '@/domain/types.fixtures'
import { useBatchStore } from '@/stores/batch'
import { useEditDraftStore } from '@/stores/edit-draft'
import { useUiStore } from '@/stores/ui'

vi.mock('@/platform/source-files', () => ({ getSourceFile: async () => undefined }))

const Edit = (await import('./Edit.vue')).default

beforeEach(() => {
  setActivePinia(createPinia())
})

it('becomes editable when the image size arrives after Edit was opened', async () => {
  const image = { ...imageRecordFixture, width: 0, height: 0, edit: null }
  useBatchStore().addImages([image])
  useUiStore().openEdit(image.id)
  const draft = useEditDraftStore()
  const wrapper = shallowMount(Edit)

  draft.setFrame({ width: 400, height: 400 })
  await nextTick()
  expect(draft.geometry.kind).toBe('unresolvable')

  useBatchStore().updateImage(image.id, { width: 800, height: 400 })
  await nextTick()
  expect(draft.geometry.kind).toBe('resolved')
  expect(draft.source).toEqual({ width: 800, height: 400 })

  // Later changes to the record must not throw away what the user has done since.
  draft.rotate(1)
  useBatchStore().updateImage(image.id, { width: 801, height: 400 })
  await nextTick()
  expect(draft.quarterTurns).toBe(1)
  wrapper.unmount()
})
