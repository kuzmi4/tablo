import { chromium } from 'playwright'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: {width: 1200, height: 1010}, deviceScaleFactor: 2,
    locale: 'ru-RU', timezoneId: 'Europe/Moscow'
  })
  await page.goto('https://kuzmi4.github.io/tablo/?lang=ru')
  await page.getByRole('button', {name:'Дизайн'}).waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({path:'website.jpg',quality:94})
} finally {
  await browser.close()
}
