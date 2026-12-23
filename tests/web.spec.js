import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const course = readFileSync('game/chase.blood', 'utf8').split('const COURSE:')[1].split('= [')[1].split(']')[0]
const gates = [...course.replaceAll('f32','').matchAll(/\(([\d.]+),([\d.]+)\)/g)].map(([,t,y])=>[+t,+y])
const ready = page => expect(page.locator('body')).toHaveAttribute('data-scene', '0', {timeout:14000})
const phase = (page, scene, timeout=5500) => expect(page.locator('body')).toHaveAttribute('data-scene',String(scene),{timeout})
function monitor(page) {
  const faults = []
  page.on('pageerror', e => faults.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') faults.push(m.text().slice(0,160)) })
  return faults
}

test('play through the entire web episode with a pointer', async ({page}) => {
  const faults=monitor(page)
  await page.addInitScript(() => {
    window.plays = []
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function (...args) {
      window.plays.push(this.buffer.duration)
      return start.apply(this,args)
    }
  })
  await page.goto('/')
  await ready(page)
  await page.keyboard.press('Enter')
  await phase(page,1)
  await phase(page,2,12000)
  const box=await page.locator('canvas').boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  // Drive the real pointer along the course. No writes to game memory.
  for (;;) {
    const {scene,age} = await page.locator('body').evaluate(el=>({scene:+el.dataset.scene,age:+el.dataset.age}))
    if (scene!==2) break
    const t=age+0.133
    let i=1
    while(i<gates.length-1 && gates[i][0]<t) i++
    const [a,p]=gates[i-1], [b,q]=gates[i]
    const u=Math.min(1,(t-a)/(b-a))
    const height=p+(q-p)*u*u*(3-2*u)
    await page.mouse.move(box.x+box.width/2,box.y+box.height*(1-height/1000))
    await page.waitForTimeout(28)
  }
  await page.mouse.up()
  await phase(page,4)
  await expect(page.locator('body')).toHaveAttribute('data-pearls','69')
  await expect(page.locator('body')).toHaveAttribute('data-hearts','3')
  await phase(page,5,17000)
  const plays=await page.evaluate(()=>window.plays)
  for (const duration of [1.84,1.84/0.79,2/0.93,0.58,1.13]) {
    expect(plays.some(v=>Math.abs(v-duration)<0.03)).toBe(true)
  }
  await page.keyboard.press('r')
  await phase(page,1)
  expect(faults).toEqual([])
})

test('offline file loads and responds to skip, pause, mute and retry', async ({page,context})=>{
  const faults=monitor(page)
  await context.setOffline(true)
  await page.goto(pathToFileURL('Finding Dax.html').href)
  await ready(page)
  await page.locator('canvas').click()
  await phase(page,1)
  await page.waitForTimeout(850)
  await page.keyboard.press('Enter')
  await phase(page,2)
  await page.keyboard.press('Space')
  await page.keyboard.press('p')
  const body=page.locator('body')
  await expect(body).toHaveAttribute('data-paused','true')
  await page.keyboard.press('m')
  await expect(body).toHaveAttribute('data-muted','true')
  await page.keyboard.press('p')
  await expect(body).toHaveAttribute('data-paused','false')
  await phase(page,3,17000)
  await page.waitForTimeout(1100)
  await page.keyboard.press('Enter')
  await phase(page,2)
  await expect(body).toHaveAttribute('data-hearts','3')
  expect(faults).toEqual([])
})

test('touch in portrait follows the rotated playfield',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const faults=monitor(page)
  await page.goto('http://127.0.0.1:4192/')
  await ready(page)
  const box=await page.locator('canvas').boundingBox()
  expect(box.height).toBeGreaterThan(box.width)
  await page.touchscreen.tap(box.x+box.width*0.16,box.y+box.height*0.5)
  await phase(page,1)
  await page.waitForTimeout(850)
  await page.touchscreen.tap(195,422)
  await phase(page,2)
  await page.touchscreen.tap(box.x+box.width*0.064,box.y+box.height*(1564/1777.78))
  await expect(page.locator('body')).toHaveAttribute('data-paused','true')
  expect(faults).toEqual([])
  await page.close()
})
