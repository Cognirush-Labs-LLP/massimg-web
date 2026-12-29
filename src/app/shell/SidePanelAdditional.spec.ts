import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount as mountComponent } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import SidePanelAdditional from './SidePanelAdditional.vue'
import { useSettingsStore } from '@/stores/settings'

const warmPreview = vi.fn()
const warmRun = vi.fn()
vi.mock('@/ui/preview/preview-pool', () => ({
  getPreviewPool: () => ({ warmFaceDetector: warmPreview }),
}))
vi.mock('@/ui/processing/processing-pool', () => ({
  getProcessingPool: () => ({ warmFaceDetector: warmRun }),
}))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { render: () => null } }],
})
const mount = (component: typeof SidePanelAdditional) =>
  mountComponent(component, { global: { plugins: [router] } })

beforeEach(() => {
  setActivePinia(createPinia())
  warmPreview.mockClear()
  warmRun.mockClear()
})

const toggle = '[data-testid="additional-options-toggle"]'
const hideFaces = '[data-testid="hide-faces-toggle"]'

describe('SidePanelAdditional', () => {
  it('starts expanded with Hide faces off, and collapses and expands in place', async () => {
    const wrapper = mount(SidePanelAdditional)
    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('true')
    expect(wrapper.find<HTMLInputElement>(hideFaces).element.checked).toBe(false)
    expect(useSettingsStore().hideFaces).toBe('off')
    expect(warmPreview).not.toHaveBeenCalled()
    expect(warmRun).not.toHaveBeenCalled()

    await wrapper.find(toggle).trigger('click')

    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('false')
    expect(wrapper.find(hideFaces).exists()).toBe(false)

    await wrapper.find(toggle).trigger('click')

    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('true')
    expect(wrapper.find(hideFaces).exists()).toBe(true)
    // On the checkbox's own label line, so it reads as part of Hide faces, not the options below.
    expect(wrapper.find(hideFaces).element.closest('label')!.textContent).toContain(
      '(animated images not supported)',
    )
  })

  it('turns Hide faces on with Blur face, and loads the detector straight away', async () => {
    const wrapper = mount(SidePanelAdditional)
    await wrapper.find(hideFaces).setValue(true)

    expect(useSettingsStore().hideFaces).toBe('blur')
    expect(warmPreview).toHaveBeenCalledTimes(1)
    expect(warmRun).toHaveBeenCalledTimes(1)
    expect(wrapper.find<HTMLInputElement>('[data-testid="hide-faces-blur"]').element.checked).toBe(
      true,
    )
  })

  it('switches to the smiley and remembers it when turned off and on again', async () => {
    const wrapper = mount(SidePanelAdditional)
    await wrapper.find(hideFaces).setValue(true)
    await wrapper.find('[data-testid="hide-faces-smiley"]').setValue(true)
    expect(useSettingsStore().hideFaces).toBe('smiley')

    await wrapper.find(hideFaces).setValue(false)
    expect(useSettingsStore().hideFaces).toBe('off')
    expect(wrapper.find('[data-testid="hide-faces-smiley"]').exists()).toBe(false)

    await wrapper.find(hideFaces).setValue(true)
    expect(useSettingsStore().hideFaces).toBe('smiley')
  })

  it('opens already expanded when Hide faces is on, as the mobile drawer remounts it', () => {
    useSettingsStore().hideFaces = 'blur'
    const wrapper = mount(SidePanelAdditional)

    expect(wrapper.find(toggle).attributes('aria-expanded')).toBe('true')
    expect(wrapper.find<HTMLInputElement>(hideFaces).element.checked).toBe(true)
  })

  it('ends with the language menu, each language under its own name', () => {
    const wrapper = mount(SidePanelAdditional)
    const last = wrapper.get('#additional-options').element.lastElementChild!

    expect(last.textContent).toContain('Language')
    expect(
      [...last.querySelectorAll('option')].map((option) => option.textContent?.trim()),
    ).toEqual([
      'English',
      '日本語',
      '简体中文',
      'Русский',
      'Français',
      'Deutsch',
      'Português (Brasil)',
      'Español',
    ])
    expect(last.querySelector('select')!.value).toBe('en')
  })
})
