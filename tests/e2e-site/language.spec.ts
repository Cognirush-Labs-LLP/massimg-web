import { expect, test, type Page } from '@playwright/test'

// Which language a page opens in, changing it, and remembering the change, against the production
// build: the prerendered pages and the script at the top of each are what decide the first of these.

declare const document: { documentElement: { lang: string } }
declare const history: { back: () => void }

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

const languageOf = (page: Page) => page.evaluate(() => document.documentElement.lang)
const menu = (page: Page) => page.getByTestId('language-select')
const pathOf = (page: Page) => new URL(page.url()).pathname

async function expectEnglishTool(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Select images' })).toBeVisible()
  await expect(menu(page)).toHaveValue('en')
  expect(pathOf(page)).toBe('/')
}

async function expectJapaneseTool(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: '画像を選択' })).toBeVisible()
  await expect(menu(page)).toHaveValue('ja')
  expect(pathOf(page)).toBe('/ja/')
}

test.describe('a browser set to Japanese', () => {
  test.use({ locale: 'ja-JP' })

  test('opens the tool and an English link in Japanese', async ({ page }) => {
    await page.goto('/')
    await expectJapaneseTool(page)

    await page.goto('/faq?from=test#q')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('よくある質問')
    await expect(page).toHaveURL(/\/ja\/faq\?from=test#q$/)
    expect(await languageOf(page)).toBe('ja')
  })

  test('stays in English once English is chosen, on later visits too', async ({ page }) => {
    await page.goto('/')
    await expectJapaneseTool(page)
    await menu(page).selectOption('en')
    await expectEnglishTool(page)
    expect(await languageOf(page)).toBe('en')

    await page.reload()
    await expectEnglishTool(page)
    await page.goto('/faq')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frequently Asked Questions')
  })
})

test.describe('a browser set to Simplified Chinese', () => {
  test.use({ locale: 'zh-CN' })

  test('opens in it, and can change to another translated language', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: '选择图片' })).toBeVisible()
    await expect(menu(page)).toHaveValue('zh-Hans')
    expect(pathOf(page)).toBe('/zh-Hans/')
    expect(await languageOf(page)).toBe('zh-Hans')

    await menu(page).selectOption('ja')
    await expectJapaneseTool(page)
    await page.goto('/')
    await expectJapaneseTool(page)
  })
})

test.describe('a browser set to Russian', () => {
  test.use({ locale: 'ru-RU' })

  test('opens in Russian', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Выбрать изображения' })).toBeVisible()
    await expect(menu(page)).toHaveValue('ru')
    expect(pathOf(page)).toBe('/ru/')
    expect(await languageOf(page)).toBe('ru')
  })
})

test.describe('a browser set to French', () => {
  test.use({ locale: 'fr-FR' })

  test('opens in French', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Choisir des images' })).toBeVisible()
    await expect(menu(page)).toHaveValue('fr')
    expect(pathOf(page)).toBe('/fr/')
    expect(await languageOf(page)).toBe('fr')
  })
})

test.describe('a browser set to German', () => {
  test.use({ locale: 'de-DE' })

  test('opens in German', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Bilder auswählen' })).toBeVisible()
    await expect(menu(page)).toHaveValue('de')
    expect(pathOf(page)).toBe('/de/')
    expect(await languageOf(page)).toBe('de')
  })
})

test.describe('a browser set to Brazilian Portuguese', () => {
  test.use({ locale: 'pt-BR' })

  test('opens in Brazilian Portuguese', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Selecionar imagens' })).toBeVisible()
    await expect(menu(page)).toHaveValue('pt-BR')
    expect(pathOf(page)).toBe('/pt-BR/')
    expect(await languageOf(page)).toBe('pt-BR')
  })
})

test.describe('a browser set to Mexican Spanish', () => {
  test.use({ locale: 'es-MX' })

  test('opens in Spanish', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Seleccionar imágenes' })).toBeVisible()
    await expect(menu(page)).toHaveValue('es')
    expect(pathOf(page)).toBe('/es/')
    expect(await languageOf(page)).toBe('es')
  })
})

test.describe('a browser set to Traditional Chinese', () => {
  test.use({ locale: 'zh-TW' })

  test('opens in English, not Simplified Chinese', async ({ page }) => {
    await page.goto('/')
    await expectEnglishTool(page)
  })
})

test.describe('a browser set to a language the site does not have', () => {
  test.use({ locale: 'da-DK' })

  test('opens in English', async ({ page }) => {
    await page.goto('/')
    await expectEnglishTool(page)
  })
})

test('changing the language keeps the images, and Back does not undo it', async ({ page }) => {
  await page.goto('/')
  await expectEnglishTool(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Select images' }).click()
  await (
    await chooser
  ).setFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: PNG },
    { name: 'b.png', mimeType: 'image/png', buffer: PNG },
  ])
  await expect(page.getByText('SELECTED IMAGES')).toBeVisible()

  // Inside Preview, so that there are earlier history entries holding the English address.
  await page.locator('[data-testid=gallery-tile-open]').first().click()
  await expect(page.getByTestId('preview-root')).toBeVisible()
  await menu(page).selectOption('ja')
  await expect(page.getByRole('button', { name: '圧縮 (2)' })).toBeVisible()
  await expect(page.getByTestId('preview-root')).toBeVisible()

  await page.goBack()
  await expect(page.getByText('選択した画像')).toBeVisible()
  await expect(page.getByRole('button', { name: '圧縮 (2)' })).toBeVisible()
  await expect(page).toHaveURL(/\/ja\/$/)

  // The next Back reaches the entry the visit began on and asks before leaving the app. Not
  // page.goBack(): in Firefox that does nothing when it would land on a tab's first entry.
  await page.evaluate(() => history.back())
  await expect(page.getByRole('dialog')).toContainText('Mass Image Compressor を離れますか?')
  await page.getByRole('button', { name: 'とどまる' }).click()
  await expect(page).toHaveURL(/\/ja\/$/)
  await expect(page.getByRole('button', { name: '圧縮 (2)' })).toBeVisible()
})

test('the other pages link their translations in the footer, which change the page in place', async ({
  page,
}) => {
  await page.goto('/desktop')
  await page.evaluate(() => {
    ;(globalThis as unknown as { __stayed: boolean }).__stayed = true
  })
  await page.getByRole('contentinfo').getByRole('link', { name: '日本語' }).click()
  await expect(page).toHaveURL(/\/ja\/desktop$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('デスクトップ版')

  // The marker survives only if the page was not loaded again.
  expect(
    await page.evaluate(() => (globalThis as unknown as { __stayed?: boolean }).__stayed),
  ).toBe(true)

  // Remembered: the plain address now opens in Japanese.
  await page.goto('/')
  await expectJapaneseTool(page)

  // An address that names its language wins over the saved choice, and does not replace it.
  await menu(page).selectOption('en')
  await expectEnglishTool(page)
  await page.goto('/ja/desktop')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('デスクトップ版')
  await page.goto('/')
  await expectEnglishTool(page)
})
