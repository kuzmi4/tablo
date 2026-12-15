import { chromium } from 'playwright'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const dir = resolve('extension')
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium', viewport: {width:1280, height:800}, locale:'ru-RU',
  args: ['--disable-extensions-except='+dir,'--load-extension='+dir]
})
try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker',{timeout:15000})
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(new URL('/index.html',worker.url()).href)
  await page.locator('#tiles > *').first().waitFor()
  assert.deepEqual(await page.locator('#engine option').evaluateAll(nodes=>nodes.map(n=>n.value)),['chrome','local'])
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(1200)
  assert.deepEqual(errors,[])
  await page.screenshot({path:'tablo.jpg',quality:98})
  const site = page.locator('#tiles > [data-id="books"]')
  const folder = page.locator('#tiles > [data-id="mail"]')
  await site.dragTo(folder.locator('.mini-grid'))
  await site.waitFor({state:'detached',timeout:5000})
  assert.equal(await folder.locator('.count').textContent(),'3')
  await page.reload()
  await folder.waitFor()
  assert.equal(await site.count(),0)
  assert.equal(await folder.locator('.count').textContent(),'3')
  assert.deepEqual(errors,[])
} finally {
  await context.close()
}
