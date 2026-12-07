<script setup lang="ts">
// Hide Faces in Edit (docs/hide-faces.md): how many faces will be hidden, and Add face, which turns
// on draw mode in EditFaceLayer.vue. Mounted only while Hide Faces applies to the image.
//
// Edit is opened from Preview, whose scan has usually stored the boxes already. When it has not,
// this row asks for them: `ensureFaces` reuses a scan still in flight, or runs one. Preview's pool
// is resumed for it and cancelled again on leaving, as leaving Preview itself does.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import type { ImageId } from '@/domain/types'
import { t } from '@/i18n/t'
import { getSourceFile } from '@/platform/source-files'
import { useEditDraftStore } from '@/stores/edit-draft'
import { ensureFaces } from '@/ui/faces/faces-service'
import { getPreviewPool } from '@/ui/preview/preview-pool'

const props = defineProps<{ imageId: ImageId }>()

const draft = useEditDraftStore()
const { faces, addingFace } = storeToRefs(draft)

/** The scan did not complete (the source could not be read or decoded): nothing to show. */
const unavailable = ref(false)
let scanning = false

const count = computed(() => faces.value?.length ?? 0)

onMounted(async () => {
  if (faces.value !== undefined) return
  scanning = true
  const pool = getPreviewPool()
  pool.resume()
  const file = await getSourceFile(props.imageId).catch(() => undefined)
  const boxes =
    scanning && file !== undefined
      ? await ensureFaces(props.imageId, new Uint8Array(await file.arrayBuffer()), pool)
      : null
  if (scanning && boxes === null) unavailable.value = true
})

onBeforeUnmount(() => {
  if (!scanning) return
  scanning = false
  getPreviewPool().cancel()
})
</script>

<template>
  <div
    v-if="!unavailable"
    class="faces-row"
    role="group"
    :aria-label="t('edit.faces.groupLabel')"
    data-testid="edit-faces-row"
  >
    <span class="status" role="status" data-testid="edit-faces-status">
      <template v-if="faces === undefined">{{ t('edit.faces.finding') }}</template>
      <template v-else-if="addingFace">{{ t('edit.faces.drawHint') }}</template>
      <template v-else>{{ t('edit.faces.count', { count }) }}</template>
    </span>
    <button
      v-if="addingFace"
      type="button"
      class="action active"
      data-testid="edit-faces-done"
      @click="draft.setAddingFace(false)"
    >
      {{ t('edit.faces.done') }}
    </button>
    <button
      v-else
      type="button"
      class="action"
      :disabled="faces === undefined"
      data-testid="edit-faces-add"
      @click="draft.setAddingFace(true)"
    >
      {{ t('edit.faces.add') }}
    </button>
  </div>
</template>

<style scoped>
.faces-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.status {
  color: var(--color-text-muted);
  font-size: 12.5px;
}

.action {
  flex: none;
  min-block-size: 32px;
  padding-block: 6px;
  padding-inline: 12px;
  background: var(--color-surface-control);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  font-size: 12.5px;
  font-weight: var(--font-weight-control);
  cursor: pointer;
}

.action.active {
  background: var(--color-surface-tile);
  border-color: var(--color-tint);
}

.action:disabled {
  color: var(--color-text-muted-quiet);
  cursor: not-allowed;
}
</style>
