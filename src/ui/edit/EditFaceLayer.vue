<script setup lang="ts">
// Hide Faces' boxes over Edit's image (docs/hide-faces.md): each drawn as the ellipse the mask will
// cover, turned with the image, with a × to remove it. In draw mode a drag adds one. Lives inside
// EditFrame.vue's stage, above the crop rectangle.
//
// The ellipses ignore the pointer, so the crop rectangle under them still drags; only the ×
// buttons, and the draw surface while drawing, take input. Boxes are stored in source fractions
// (`ImageRecord.faces`), so each is turned by `rotateNormalisedRect` before it is placed with
// `imageRect`, and a drawn rect goes back the same way.
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import {
  rotateNormalisedRect,
  toFrameRect,
  toNormalisedRect,
  unrotateNormalisedRect,
  type FrameRect,
  type QuarterTurns,
} from '@/domain/edit'
import { t } from '@/i18n/t'
import { boxForMaskBounds, maskBoundsOf } from '@/pipeline/stages/mask'
import { useEditDraftStore } from '@/stores/edit-draft'

const props = defineProps<{
  /** The drawn (rotated) image inside the stage, in stage pixels. */
  imageRect: FrameRect
  quarterTurns: QuarterTurns
}>()

/** A drag smaller than this, in stage pixels on either side, is a tap and adds nothing. */
const MIN_DRAWN_PX = 12
/** The × button's visible size; its touch target is larger (`::before`). */
const REMOVE_PX = 22

const draft = useEditDraftStore()
const { faces, addingFace, frame } = storeToRefs(draft)

const ellipses = computed<FrameRect[]>(() =>
  (faces.value ?? []).map((box) =>
    toFrameRect(rotateNormalisedRect(maskBoundsOf(box), props.quarterTurns), props.imageRect),
  ),
)

function px(value: number): string {
  return `${value}px`
}

function rectStyle(rect: FrameRect): Record<string, string> {
  return { left: px(rect.left), top: px(rect.top), width: px(rect.width), height: px(rect.height) }
}

/** At the ellipse's top-right corner, kept inside the stage so it is never clipped. */
function removeStyle(rect: FrameRect): Record<string, string> {
  const clamp = (value: number, max: number): number => Math.min(Math.max(0, value), max)
  return {
    left: px(clamp(rect.left + rect.width - REMOVE_PX / 2, frame.value.width - REMOVE_PX)),
    top: px(clamp(rect.top - REMOVE_PX / 2, frame.value.height - REMOVE_PX)),
  }
}

interface Drawing {
  pointerId: number
  originX: number
  originY: number
  x: number
  y: number
}

const drawing = ref<Drawing | null>(null)

/** A point of the event in stage pixels, kept on the image. */
function pointOf(event: PointerEvent): { x: number; y: number } {
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const { left, top, width, height } = props.imageRect
  return {
    x: Math.min(Math.max(event.clientX - bounds.left, left), left + width),
    y: Math.min(Math.max(event.clientY - bounds.top, top), top + height),
  }
}

const drawnRect = computed<FrameRect | null>(() => {
  const value = drawing.value
  if (value === null) return null
  return {
    left: Math.min(value.originX, value.x),
    top: Math.min(value.originY, value.y),
    width: Math.abs(value.x - value.originX),
    height: Math.abs(value.y - value.originY),
  }
})

function onPointerDown(event: PointerEvent): void {
  if (drawing.value !== null) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  const point = pointOf(event)
  drawing.value = { pointerId: event.pointerId, originX: point.x, originY: point.y, ...point }
}

function onPointerMove(event: PointerEvent): void {
  if (drawing.value?.pointerId !== event.pointerId) return
  drawing.value = { ...drawing.value, ...pointOf(event) }
}

function onPointerUp(event: PointerEvent): void {
  if (drawing.value?.pointerId !== event.pointerId) return
  const rect = drawnRect.value
  drawing.value = null
  if (rect === null || rect.width < MIN_DRAWN_PX || rect.height < MIN_DRAWN_PX) return
  const bounds = unrotateNormalisedRect(toNormalisedRect(rect, props.imageRect), props.quarterTurns)
  draft.addFace(boxForMaskBounds(bounds))
}

function onPointerCancel(event: PointerEvent): void {
  if (drawing.value?.pointerId === event.pointerId) drawing.value = null
}
</script>

<template>
  <div class="face-layer" data-testid="edit-face-layer">
    <div
      v-for="(rect, index) in ellipses"
      :key="`ellipse-${index}`"
      class="face-ellipse"
      :style="rectStyle(rect)"
      data-testid="edit-face"
    ></div>

    <div
      v-if="addingFace"
      class="draw-surface"
      data-testid="edit-face-draw"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
    ></div>
    <div v-if="drawnRect" class="face-ellipse drawing" :style="rectStyle(drawnRect)"></div>

    <button
      v-for="(rect, index) in ellipses"
      :key="`remove-${index}`"
      type="button"
      class="face-remove"
      :style="removeStyle(rect)"
      :aria-label="t('edit.faces.remove', { number: index + 1 })"
      data-testid="edit-face-remove"
      @click="draft.removeFace(index)"
    >
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        <path
          d="M2 2l6 6M8 2l-6 6"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.face-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.face-ellipse {
  position: absolute;
  border: 2px dashed var(--color-primary);
  border-radius: 50%;
  /* A dark ring outside the dashes keeps the outline visible on light skin and backgrounds. */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6);
}

.face-ellipse.drawing {
  border-style: solid;
}

.draw-surface {
  position: absolute;
  inset: 0;
  cursor: crosshair;
  touch-action: none;
  pointer-events: auto;
}

.face-remove {
  position: absolute;
  display: grid;
  place-items: center;
  inline-size: 22px;
  block-size: 22px;
  padding: 0;
  background: rgba(0, 0, 0, 0.75);
  border: 1px solid var(--color-primary);
  border-radius: 50%;
  color: var(--color-primary);
  cursor: pointer;
  pointer-events: auto;
}

.face-remove::before {
  content: '';
  position: absolute;
  inset: -11px;
}

.face-remove:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
