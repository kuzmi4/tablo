import { chromium } from 'playwright'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: {width: 1200, height: 1200}, deviceScaleFactor: 2,
    locale: 'ru-RU', timezoneId: 'Europe/Moscow'
  })
  await page.goto(process.env.WEBSITE_URL || 'https://kuzmi4.github.io/tablo/?lang=ru')
  const demo = page.frameLocator('.scene iframe')
  await demo.locator('#tiles > *').first().waitFor({timeout: 15000})
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({path:'website.jpg',quality:94})
} finally {
  await browser.close()
}
