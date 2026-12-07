import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import type { FrameRect, PixelSize, QuarterTurns } from '@/domain/edit'
import type { ImageRecord, NormalisedRect } from '@/domain/types'
import { imageRecordFixture } from '@/domain/types.fixtures'
import { boxForMaskBounds } from '@/pipeline/stages/mask'
import { useBatchStore } from '@/stores/batch'
import { useEditDraftStore } from '@/stores/edit-draft'
import { useUiStore } from '@/stores/ui'
import EditFaceLayer from './EditFaceLayer.vue'

// An 800 × 400 source fitted into a 400 × 400 stage: drawn 400 × 200, from y = 100.
const SOURCE: PixelSize = { width: 800, height: 400 }
const FRAME: PixelSize = { width: 400, height: 400 }
const UPRIGHT: FrameRect = { left: 0, top: 100, width: 400, height: 200 }
// The same source turned a quarter: drawn 200 × 400, from x = 100.
const TURNED: FrameRect = { left: 100, top: 0, width: 200, height: 400 }

const CENTRE: NormalisedRect = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }
const TOP_LEFT: NormalisedRect = { x: 0, y: 0, width: 0.2, height: 0.2 }

function seed(faces: NormalisedRect[] | undefined): void {
  const image: ImageRecord = {
    ...imageRecordFixture,
    width: SOURCE.width,
    height: SOURCE.height,
    edit: null,
    ...(faces ? { faces } : {}),
  }
  useBatchStore().addImages([image])
  useUiStore().openEdit(image.id)
  useEditDraftStore().initFor(image, FRAME)
}

function mountLayer(imageRect = UPRIGHT, quarterTurns: QuarterTurns = 0) {
  return mount(EditFaceLayer, { props: { imageRect, quarterTurns } })
}

function boxOf(element: Element): number[] {
  const style = (element as HTMLElement).style
  return [style.left, style.top, style.width, style.height].map((value) => parseFloat(value))
}

/** A real `PointerEvent`; see EditFrame.spec.ts for why `trigger` cannot set `clientX`. */
async function pointer(element: Element, type: string, init: PointerEventInit): Promise<void> {
  element.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, ...init }))
  await nextTick()
}

async function drag(element: Element, from: [number, number], to: [number, number]) {
  ;(element as HTMLElement & { setPointerCapture: () => void }).setPointerCapture = vi.fn()
  await pointer(element, 'pointerdown', { pointerId: 3, clientX: from[0], clientY: from[1] })
  await pointer(element, 'pointermove', { pointerId: 3, clientX: to[0], clientY: to[1] })
  await pointer(element, 'pointerup', { pointerId: 3, clientX: to[0], clientY: to[1] })
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('EditFaceLayer', () => {
  it('draws each box as the ellipse the mask covers', () => {
    seed([CENTRE])
    const faces = mountLayer().findAll('[data-testid="edit-face"]')

    // The box spans 200–600 × 100–300 source pixels; its mask ellipse is 90% of that, halved.
    expect(faces).toHaveLength(1)
    const [left, top, width, height] = boxOf(faces[0]!.element)
    expect(left).toBeCloseTo(110)
    expect(top).toBeCloseTo(155)
    expect(width).toBeCloseTo(180)
    expect(height).toBeCloseTo(90)
  })

  it('turns the ellipses with the image', () => {
    seed([TOP_LEFT])
    const face = mountLayer(TURNED, 1).get('[data-testid="edit-face"]')

    // A quarter turn clockwise carries the source's top-left corner to the drawn top-right.
    const [left, top, width, height] = boxOf(face.element)
    expect(left).toBeCloseTo(262)
    expect(top).toBeCloseTo(4)
    expect(width).toBeCloseTo(36)
    expect(height).toBeCloseTo(72)
  })

  it('removes the face whose × is pressed', async () => {
    seed([CENTRE, TOP_LEFT])
    const wrapper = mountLayer()
    const buttons = wrapper.findAll('[data-testid="edit-face-remove"]')
    expect(buttons[1]!.attributes('aria-label')).toBe('Remove face 2')

    await buttons[1]!.trigger('click')

    expect(useEditDraftStore().faces).toEqual([CENTRE])
    expect(wrapper.findAll('[data-testid="edit-face"]')).toHaveLength(1)
  })

  it('adds the face drawn in draw mode, so that its mask covers exactly the drawn ellipse', async () => {
    seed([])
    const draft = useEditDraftStore()
    const wrapper = mountLayer()
    expect(wrapper.find('[data-testid="edit-face-draw"]').exists()).toBe(false)

    draft.setAddingFace(true)
    await nextTick()
    await drag(wrapper.get('[data-testid="edit-face-draw"]').element, [110, 155], [290, 245])

    const [added] = draft.faces!
    const expected = boxForMaskBounds({ x: 0.275, y: 0.275, width: 0.45, height: 0.45 })
    expect(added!.x).toBeCloseTo(expected.x)
    expect(added!.y).toBeCloseTo(expected.y)
    expect(added!.width).toBeCloseTo(expected.width)
    expect(added!.height).toBeCloseTo(expected.height)
    expect(draft.addingFace).toBe(true)
  })

  it('keeps a drawn face on the image, and in source terms when the image is turned', async () => {
    seed([])
    const draft = useEditDraftStore()
    draft.setAddingFace(true)
    const wrapper = mountLayer(TURNED, 1)
    await nextTick()

    // From the stage's top-right corner, outside the image, into it: clamped to its top-right.
    await drag(wrapper.get('[data-testid="edit-face-draw"]').element, [400, -20], [260, 80])

    // The drawn top-right corner of the turned image is the source's top-left.
    const bounds = boxForMaskBounds({ x: 0, y: 0, width: 0.2, height: 0.2 })
    const [added] = draft.faces!
    expect(added!.x).toBeCloseTo(bounds.x)
    expect(added!.y).toBeCloseTo(bounds.y)
    expect(added!.width).toBeCloseTo(bounds.width)
    expect(added!.height).toBeCloseTo(bounds.height)
  })

  it('adds nothing for a tap', async () => {
    seed([])
    const draft = useEditDraftStore()
    draft.setAddingFace(true)
    const wrapper = mountLayer()
    await nextTick()

    await drag(wrapper.get('[data-testid="edit-face-draw"]').element, [200, 200], [205, 204])

    expect(draft.faces).toEqual([])
  })
})
