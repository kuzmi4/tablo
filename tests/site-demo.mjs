import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve('docs')
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png'}
const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path.endsWith('/')) path += 'index.html'
    const file = join(root, path)
    const body = await readFile(file)
    res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'})
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}, locale:'ru-RU', timezoneId:'Europe/Moscow'})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(base + '/demo/?lang=ru')
  await page.locator('#tiles > [data-id]').first().waitFor({timeout:10000})
  assert.deepEqual(await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return [style.getPropertyValue('--primary').trim(), style.getPropertyValue('--panel-radius').trim()]
  }), ['#23392d', '15px'])
  await page.locator('#settings-button').click()
  await page.locator('#wall').selectOption('sea')
  await page.waitForTimeout(100)
  assert.equal(await page.locator('html').getAttribute('data-wall'), 'sea')
  await page.keyboard.press('Escape')
  await page.locator('#select-sites').click()
  await page.locator('#tiles > [data-id]').first().click()
  assert.equal(await page.locator('.selection-bar').count(), 1)

  const home = await browser.newPage({viewport:{width:1200,height:1000}, locale:'ru-RU'})
  const homeErrors = []
  home.on('pageerror', error => homeErrors.push(error.message))
  await home.goto(base + '/?lang=ru')
  const frame = home.frameLocator('.scene iframe')
  await frame.locator('#tiles > [data-id]').first().waitFor({timeout:10000})
  assert.deepEqual(homeErrors, [])
  assert.deepEqual(errors, [])
  console.log('PASS real extension demo on website')
} finally {
  await browser.close()
  server.close()
}
