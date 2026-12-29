import { expect, test } from '@playwright/test'

// Typed one key at a time in a real browser: the field is redrawn between keys, which is what once
// turned "1.5" into 15. The Danish browser writes decimal commas and is a language the app does
// not have, which shows that numbers follow the interface language instead.
// Rules: docs/culture-specific/README.md.

const SETTINGS_MODULE_PATH = '/src/stores/settings.ts'
const NUMBERS_MODULE_PATH = '/src/i18n/numbers.ts'

test.use({ locale: 'da-DK' })

test('the size field reads a period, a comma and full-width digits', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('quality-target-size').click()
  await page.getByTestId('quality-unit-mb').click()
  const field = page.getByTestId('quality-size-field')

  for (const [typed, shown, bytes] of [
    ['1.5', '1.5', 1_500_000],
    ['0,5', '0,5', 500_000],
    ['66,66', '66,66', 66_660_000],
    ['５００', '500', 500_000_000],
  ] as const) {
    await field.fill('')
    await field.pressSequentially(typed)

    await expect(field).toHaveValue(shown)
    const quality = await page.evaluate(async (path) => {
      const { useSettingsStore } = await import(/* @vite-ignore */ path)
      return { ...useSettingsStore().quality } as unknown
    }, SETTINGS_MODULE_PATH)
    expect(quality).toEqual({ kind: 'size', targetBytes: bytes })
  }
})

test('sizes follow the interface language, not the browser', async ({ page }) => {
  for (const [path, shown] of [
    ['/', '12.33\u00a0MB'],
    ['/ja/', '12.33\u00a0MB'],
    ['/de/', '12,33\u00a0MB'],
    ['/pt-BR/', '12,33\u00a0MB'],
    ['/es/', '12,33\u00a0MB'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByTestId('quality-target-size')).toBeVisible()
    const size = await page.evaluate(async (modulePath) => {
      const { formatSize } = await import(/* @vite-ignore */ modulePath)
      return formatSize(12_334_000) as string
    }, NUMBERS_MODULE_PATH)
    expect(size).toBe(shown)
  }
})
