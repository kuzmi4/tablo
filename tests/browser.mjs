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
  const violations = []
  page.on('console', msg => {
    if (/content security policy|violates.*directive/i.test(msg.text())) violations.push(msg.text())
  })
  const requests = []
  await page.route('https://fixture.invalid/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  const links = await page.evaluate(() => {
    const origin = 'https://fixture.invalid'
    return artworkLinks(`<base href="/assets/"><style>body{display:none}</style>
      <link rel="apple-touch-icon" href="mark.png" sizes="180x180">
      <body style="color:red"><header StYle
 = "padding:2px">
      <img style="width:2px" src="https://fixture.invalid/pixel">
      <svg/style="color:blue"><path style="fill:red"/></svg>
      </header><script>throw Error("remote script executed")</script></body>`, origin, origin+'/')
  })
  assert.ok(links.some(([url]) => url==='https://fixture.invalid/assets/mark.png'))
  await page.screenshot({path:'tablo.jpg',quality:98})
  // Observe the native click after Tablo's handlers, then cancel only in the test.
  const launch = () => page.locator('#tiles a:has(.tile-icon)').first().evaluate(async link => {
    let cancelled
    window.addEventListener('click', event => {
      cancelled = event.defaultPrevented
      event.preventDefault()
    }, {once:true})
    link.click()
    if (document.querySelector(".launch")) throw Error("Synchronous launch")
    await new Promise(requestAnimationFrame)
    return {cancelled, visible:!!document.querySelector('.launch:modal')}
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  assert.deepEqual(await launch(), {cancelled:false, visible:false})
  await page.emulateMedia({reducedMotion:'no-preference'})
  assert.deepEqual(await launch(), {cancelled:false, visible:true})
  const effect = () => page.locator('.launch').getAttribute('data-effect')
  let previous = await effect()
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.launch').count(), 0)
    assert.deepEqual(await launch(), {cancelled:false, visible:true})
    const current = await effect()
    assert.ok(['portal','curtain','rise','prism'].includes(current))
    assert.notEqual(current, previous)
    previous = current
  }
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.launch').count(), 0)
  assert.deepEqual(await launch(), {cancelled:false, visible:true})
  await page.keyboard.press('a')
  await page.mouse.click(10,10)
  await page.locator('.launch-message:not(:empty)').waitFor({timeout:6500})
  assert.equal(await page.locator('.launch:modal').count(),1)
  await page.locator('.launch button').click()
  assert.equal(await page.locator('.launch').count(),0)
  const site = page.locator('#tiles > [data-id="books"]')
  const folder = page.locator('#tiles > [data-id="mail"]')
  await site.dragTo(folder.locator('.mini-grid'))
  await site.waitFor({state:'detached',timeout:5000})
  assert.equal(await folder.locator('.count').textContent(),'3')
  assert.deepEqual(violations,[])
  assert.deepEqual(requests,[])
  await page.reload()
  await folder.waitFor()
  assert.equal(await site.count(),0)
  assert.equal(await folder.locator('.count').textContent(),'3')
  assert.deepEqual(errors,[])
  const bookLink = folder.locator('a[href*="author.today"]')
  const oc = page.locator('#tiles > [data-id="oc"]')
  const cell = await oc.evaluate(el=>el.style.gridArea)
  await bookLink.dragTo(oc)
  await site.waitFor({timeout:5000})
  assert.equal(await folder.locator('.count').textContent(),'2')
  const rect = await site.evaluate(el=>el.style.gridArea)
  assert.equal(rect,cell)
  await site.dragTo(folder.locator('.mini-grid'))
  await bookLink.waitFor()
  const video = page.locator('#tiles > [data-id="video"]')
  await bookLink.dragTo(video.locator('.mini-grid'))
  await video.locator('a[href*="author.today"]').waitFor({timeout:5000})
  await video.locator('.group-label').click()
  const source = page.locator('#folder-tiles > [data-id="books"]')
  await source.waitFor()
  const box = await source.boundingBox()
  const grid = await page.locator('#tiles').boundingBox()
  const x = grid.x+grid.width-15, y = Math.min(765,grid.y+grid.height+40)
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(x,y,{steps:16})
  await page.mouse.move(x-1,y)
  const target = await page.locator('#tiles').evaluate(el=>['--drop-x','--drop-y'].map(k=>parseFloat(el.style.getPropertyValue(k))))
  await page.mouse.up()
  await site.waitFor({timeout:5000})
  await page.reload()
  await site.waitFor()
  const placed = await site.evaluate(el=>{
    const box = el.getBoundingClientRect()
    const origin = el.parentElement.getBoundingClientRect()
    return {x:box.x-origin.x,y:box.y-origin.y}
  })
  assert.ok(Math.abs(placed.x-target[0])<2 && Math.abs(placed.y-target[1])<2, JSON.stringify({placed,grid,target}))
  assert.deepEqual(errors,[])
} finally {
  await context.close()
}
