<script setup lang="ts">
// The languages at the bottom of every page but the tool, each by its own name, so that someone who
// cannot read the current language can still find theirs. They are links, not the tool's menu,
// because search engines follow links to a page's translations and cannot use a menu.
import { useRoute, useRouter } from 'vue-router'
import { supportedLocales, type SiteLocaleCode } from '@/config/site'
import { currentLocale } from '@/i18n/locale'
import { pathInLocale, saveLocaleChoice, switchLocale } from '@/i18n/localePaths'
import { t } from '@/i18n/t'

const route = useRoute()
const router = useRouter()

// Not a RouterLink: keepLocaleOnBack sends every navigation that did not come through switchLocale
// back to the current language.
function onClick(event: MouseEvent, code: SiteLocaleCode): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    // The browser opens the link elsewhere. Without the choice saved, the script at the top of an
    // English page would send that tab back to the browser's language.
    saveLocaleChoice(code)
    return
  }
  event.preventDefault()
  void switchLocale(router, code)
}
</script>

<template>
  <nav class="language-links" :aria-label="t('site.language.label')">
    <a
      v-for="{ code, label } in supportedLocales"
      :key="code"
      :href="pathInLocale(route.path, code)"
      :hreflang="code"
      :lang="code"
      :aria-current="code === currentLocale ? 'true' : undefined"
      @click="onClick($event, code)"
      @auxclick.middle="saveLocaleChoice(code)"
    >
      {{ label }}
    </a>
  </nav>
</template>

<style scoped>
.language-links {
  display: flex;
  flex-basis: 100%;
  flex-wrap: wrap;
  gap: 6px 18px;
}

.language-links a {
  padding-block: 4px;
  color: var(--color-primary);
  font-size: 13px;
  text-decoration: none;
}

.language-links a:hover {
  color: var(--color-tint);
}

.language-links a[aria-current] {
  text-decoration: underline;
}
</style>
