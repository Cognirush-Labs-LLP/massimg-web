import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SidePanelQuality from './SidePanelQuality.vue'
import { useSettingsStore } from '@/stores/settings'

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SidePanelQuality', () => {
  it('defaults to the Quality target, slider at 70, MED chip active', () => {
    const wrapper = mount(SidePanelQuality)

    expect(wrapper.find('[data-testid="quality-target-quality"]').attributes('aria-pressed')).toBe(
      'true',
    )
    expect(wrapper.find<HTMLInputElement>('[data-testid="quality-slider"]').element.value).toBe(
      '70',
    )
    expect(wrapper.find('[data-testid="quality-chip-med"]').classes()).toContain('active')
    expect(wrapper.find('[data-testid="quality-chip-low"]').classes()).not.toContain('active')
  })

  it('dragging the slider writes settings.quality.value', async () => {
    const wrapper = mount(SidePanelQuality)
    const slider = wrapper.find('[data-testid="quality-slider"]')

    await slider.setValue('55')

    expect(useSettingsStore().quality).toEqual({ kind: 'quality', value: 55 })
  })

  it('a chip sets the slider value directly (still freely adjustable after)', async () => {
    const wrapper = mount(SidePanelQuality)

    await wrapper.find('[data-testid="quality-chip-low"]').trigger('click')

    expect(useSettingsStore().quality).toEqual({ kind: 'quality', value: 40 })
  })

  it('switching to Size target writes a size setting and shows the field + unit toggle', async () => {
    const wrapper = mount(SidePanelQuality)

    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')

    expect(useSettingsStore().quality.kind).toBe('size')
    expect(wrapper.find('[data-testid="quality-size-field"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="quality-unit-kb"]').attributes('aria-pressed')).toBe('true')
  })

  it('the size field writes targetBytes in KB by default', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')

    await wrapper.find('[data-testid="quality-size-field"]').setValue('500')

    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 500 * 1000 })
  })

  it('switching the unit recomputes bytes from the same displayed number, not the stored bytes', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    await wrapper.find('[data-testid="quality-size-field"]').setValue('500')

    await wrapper.find('[data-testid="quality-unit-mb"]').trigger('click')

    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 500 * 1000 * 1000 })
    expect(wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]').element.value).toBe(
      '500',
    )
  })

  it('an emptied, zero or unparsable size field leaves the last valid target in the store', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    const field = wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]')
    await field.setValue('300')

    for (const typed of ['', '0', '.', '0.0001']) {
      await field.setValue(typed)
      expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 300 * 1000 })
    }
    expect(field.element.value).not.toContain('NaN')
  })

  it('a second decimal point is dropped rather than turning the value into NaN', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    const field = wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]')

    await field.setValue('1.2.3')

    expect(field.element.value).toBe('1.23')
    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 1230 })
  })

  it('keeps a decimal mark typed one key at a time', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    const field = wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]')

    await field.setValue('1')
    await field.setValue('1.')
    expect(field.element.value).toBe('1.')
    await field.setValue('1.5')

    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 1500 })
  })

  it('accepts a comma as the decimal mark', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    await wrapper.find('[data-testid="quality-unit-mb"]').trigger('click')
    const field = wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]')

    await field.setValue('0,5')

    expect(field.element.value).toBe('0,5')
    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 500_000 })
  })

  it("shows a stored target with the interface language's decimal mark", () => {
    // No published language writes a decimal comma yet, so the answer of `Intl` is replaced.
    vi.spyOn(Intl.NumberFormat.prototype, 'formatToParts').mockReturnValue([
      { type: 'decimal', value: ',' },
    ])
    useSettingsStore().quality = { kind: 'size', targetBytes: 1500 }
    const wrapper = mount(SidePanelQuality)

    expect(wrapper.find<HTMLInputElement>('[data-testid="quality-size-field"]').element.value).toBe(
      '1,5',
    )
  })

  it('changing the unit with an empty field keeps the last valid target', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    await wrapper.find('[data-testid="quality-size-field"]').setValue('300')
    await wrapper.find('[data-testid="quality-size-field"]').setValue('')

    await wrapper.find('[data-testid="quality-unit-mb"]').trigger('click')

    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 300 * 1000 })
  })

  it('returning to Size after leaving the field empty restores the default, not 0', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    await wrapper.find('[data-testid="quality-size-field"]').setValue('')
    await wrapper.find('[data-testid="quality-target-quality"]').trigger('click')

    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')

    expect(useSettingsStore().quality).toEqual({ kind: 'size', targetBytes: 500 * 1000 })
  })

  it('switching back to Quality target after Size resets to the store default of 70', async () => {
    const wrapper = mount(SidePanelQuality)
    await wrapper.find('[data-testid="quality-target-size"]').trigger('click')
    await wrapper.find('[data-testid="quality-size-field"]').setValue('500')

    await wrapper.find('[data-testid="quality-target-quality"]').trigger('click')

    expect(useSettingsStore().quality).toEqual({ kind: 'quality', value: 70 })
  })

  it('the Size target is not disabled today (T30/D1 found no prohibitive format)', () => {
    const wrapper = mount(SidePanelQuality)

    expect(
      wrapper.find('[data-testid="quality-target-size"]').attributes('disabled'),
    ).toBeUndefined()
  })
})
