<script setup lang="ts">
// "Additional options" at the foot of the side panel: a link-styled disclosure that expands in
// place, holding Hide Faces (docs/hide-faces.md) and the language menu, which stays last. It opens no
// dialog and takes no stage space.
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import LanguageSelect from '@/app/site/LanguageSelect.vue'
import { t } from '@/i18n/t'
import type { FaceMaskStyle } from '@/domain/types'
import { useSettingsStore } from '@/stores/settings'
import { getPreviewPool } from '@/ui/preview/preview-pool'
import { getProcessingPool } from '@/ui/processing/processing-pool'

const settings = useSettingsStore()
const { hideFaces } = storeToRefs(settings)

const open = ref(true)
const lastStyle = ref<FaceMaskStyle>(hideFaces.value === 'off' ? 'blur' : hideFaces.value)

function choose(style: FaceMaskStyle | 'off'): void {
  if (style !== 'off') {
    lastStyle.value = style
    // Loaded as soon as the option is chosen, in both pools that detect (Preview's and the run's),
    // so neither the first Preview nor the first run waits for the download.
    getPreviewPool().warmFaceDetector()
    getProcessingPool().warmFaceDetector()
  }
  settings.hideFaces = style
}

function onToggle(event: Event): void {
  choose((event.target as HTMLInputElement).checked ? lastStyle.value : 'off')
}
</script>

<template>
  <div class="additional">
    <button
      type="button"
      class="additional-toggle"
      :aria-expanded="open"
      aria-controls="additional-options"
      data-testid="additional-options-toggle"
      @click="open = !open"
    >
      <span>{{ t('panel.additional.toggle') }}</span>
      <span class="chevron" :class="{ open }" aria-hidden="true">›</span>
    </button>

    <div v-if="open" id="additional-options" class="additional-body">
      <label class="choice">
        <input
          type="checkbox"
          :checked="hideFaces !== 'off'"
          data-testid="hide-faces-toggle"
          @change="onToggle"
        />
        <span>{{ t('panel.additional.hideFaces') }}</span>
        <span class="hint" data-testid="hide-faces-note">{{
          t('panel.additional.stillOnly')
        }}</span>
      </label>

      <fieldset v-if="hideFaces !== 'off'" class="styles">
        <legend class="visually-hidden">{{ t('panel.additional.hideFacesStyle') }}</legend>
        <label class="choice">
          <input
            type="radio"
            name="hide-faces-style"
            :checked="hideFaces === 'blur'"
            data-testid="hide-faces-blur"
            @change="choose('blur')"
          />
          <span>{{ t('panel.additional.blurFace') }}</span>
        </label>
        <label class="choice">
          <input
            type="radio"
            name="hide-faces-style"
            :checked="hideFaces === 'smiley'"
            data-testid="hide-faces-smiley"
            @change="choose('smiley')"
          />
          <span>{{ t('panel.additional.drawSmiley') }}</span>
        </label>
      </fieldset>

      <LanguageSelect />
    </div>
  </div>
</template>

<style scoped>
.additional {
  padding-block: 0.5rem 1rem;
  padding-inline: 1rem;
}

/* Reads as a link, but keeps a full touch-sized target. */
.additional-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-block-size: 44px;
  padding: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 13px;
  cursor: pointer;
}

/* Not on the button: the arrow would be underlined too, and its line turns with it. */
.additional-toggle > :first-child {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.additional-toggle:hover {
  color: var(--color-primary);
}

.chevron {
  display: inline-block;
  transition: transform 120ms ease-out;
}

.chevron.open {
  transform: rotate(90deg);
}

.additional-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.styles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-block: 0;
  padding-inline: 24px 0;
  border: none;
}

.choice {
  display: flex;
  align-items: center;
  gap: 8px;
  min-block-size: 32px;
  color: var(--color-primary);
  font-size: 13px;
  cursor: pointer;
}

.choice input {
  inline-size: 16px;
  block-size: 16px;
  margin: 0;
  accent-color: var(--color-tint);
}

.hint {
  color: var(--color-text-muted);
  font-size: 12px;
}

@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
