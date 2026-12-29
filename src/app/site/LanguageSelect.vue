<script setup lang="ts">
// The language menu, last in the tool's Additional options. The other pages have LanguageLinks.vue.
// Each language is listed by its own name, and the globe marks the menu, so that someone who cannot
// read the current language can still find theirs.
import { useRouter } from 'vue-router'
import { supportedLocales, type SiteLocaleCode } from '@/config/site'
import { currentLocale } from '@/i18n/locale'
import { switchLocale } from '@/i18n/localePaths'
import { t } from '@/i18n/t'

const router = useRouter()

function onChange(event: Event): void {
  void switchLocale(router, (event.target as HTMLSelectElement).value as SiteLocaleCode)
}
</script>

<template>
  <label class="language">
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM1.5 8h13M8 1.5c2 1.8 3 4 3 6.5s-1 4.7-3 6.5c-2-1.8-3-4-3-6.5s1-4.7 3-6.5Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.2"
      />
    </svg>
    <span>{{ t('site.language.label') }}</span>
    <!-- autocomplete="off": Firefox otherwise restores the menu's old value on reload, whatever
         language the page is in. -->
    <select autocomplete="off" data-testid="language-select" @change="onChange">
      <option
        v-for="{ code, label } in supportedLocales"
        :key="code"
        :value="code"
        :lang="code"
        :selected="code === currentLocale"
      >
        {{ label }}
      </option>
    </select>
  </label>
</template>

<style scoped>
.language {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-primary);
  font-size: 13px;
}

.language svg {
  flex: none;
}

.language select {
  min-block-size: 32px;
  padding-inline: 8px;
  background: var(--color-surface-control);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  font-size: 13px;
}
</style>
