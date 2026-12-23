'use strict'
const canvas = document.getElementById('ocean')
const statusText = document.getElementById('status')
const cover = document.getElementById('loading')
const state = document.body.dataset
const keys = new Set(), samples = [], channels = []
const input = new Float32Array(16)
let audio, volume, pointer, previous, timer, busy = true, paused = false, fail = false
let padA = false, padMenu = false

// The browser just plays the mono PCM buffers made by Blood.
function unlock() {
  if (!audio) {
    audio = new AudioContext({ latencyHint: 'interactive' })
    volume = audio.createGain()
    volume.gain.value = state.muted === 'true' ? 0 : 1
    volume.connect(audio.destination)
  }
  if (audio.state !== 'running') audio.resume().catch(() => {})
}
function play(flags, mask) {
  if (!audio) return
  if (flags & 4) for (const node of channels) node?.stop()
  if (flags & 8) channels[10]?.stop()
  if (paused) audio.suspend().catch(() => {})
  else if (audio.state === 'suspended') audio.resume().catch(() => {})
  volume.gain.value = flags & 2 ? 0 : 1
  for (let id = 0; mask; ++id, mask >>>= 1) {
    if (!(mask & 1)) continue
    const sample = samples[id]
    if (!sample.buffer) {
      sample.buffer = audio.createBuffer(1, sample.pcm.length, sample.rate)
      sample.buffer.copyToChannel(sample.pcm, 0)
      sample.pcm = null
    }
    channels[id]?.stop()
    const node = channels[id] = audio.createBufferSource()
    node.loop = !!sample.repeat
    node.buffer = sample.buffer
    node.connect(volume)
    node.onended = () => {
      node.disconnect()
      if (channels[id] === node) channels[id] = null
    }
    node.start()
  }
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{})
  else document.documentElement.requestFullscreen?.().catch(()=>{})
}
const actions = { Space:2, Enter:2, NumpadEnter:2, ArrowRight:3, KeyD:3, Escape:4, KeyP:4, KeyM:5, KeyR:6 }
function wake() {
  if (!busy && !fail) sendInput()
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (!actions[e.code] && !['KeyW','KeyS','ArrowUp','ArrowDown','KeyF'].includes(e.code)) return
  e.preventDefault()
  if (e.repeat) return
  unlock()
  keys.add(e.code)
  if (e.code === 'KeyF') fullscreen()
  if (actions[e.code]) input[actions[e.code]] = 1
  wake()
})
addEventListener('keyup', e => keys.delete(e.code))
function coords(event) {
  const r = canvas.getBoundingClientRect()
  let x = (event.clientX - r.left) / r.width
  let y = (event.clientY - r.top) / r.height
  if (r.height > r.width) [x, y] = [y, 1 - x]
  return [x * (16000 / 9), y * 1000]
}
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || pointer !== undefined) return
  e.preventDefault()
  unlock()
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  const [x,y] = coords(e)
  input.set([1,x,y,1,y],7)
  wake()
})
canvas.addEventListener('pointermove', e => {
  if (pointer === e.pointerId) input[11] = coords(e)[1]
})
function release() {
  pointer = undefined
  input[10] = 0
}
canvas.addEventListener('lostpointercapture', e => { if (pointer === e.pointerId) release() })
canvas.addEventListener('contextmenu', e => e.preventDefault())
function suspend() {
  keys.clear()
  release()
  input[12] = 1
  previous = 0
  wake()
}
addEventListener('blur', suspend)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
  else { previous = 0; wake() }
})
function pollPad() {
  const pad = navigator.getGamepads?.()?.[0]
  const a = !!pad?.buttons[0]?.pressed, menu = !!pad?.buttons[9]?.pressed
  if (a && !padA) { input[2] = 1; unlock() }
  if (menu && !padMenu) input[4] = 1
  padA = a
  padMenu = menu
  const axis = -(pad?.axes[1] || 0)
  return Math.abs(axis) > .15 ? axis : 0
}
function checkPad() {
  pollPad()
  if (input[2] || input[4]) wake()
  else if (paused && !document.hidden) timer = setTimeout(checkPad, 80)
}
function sendInput() {
  clearTimeout(timer)
  if (busy || fail || (document.hidden && !input[12])) return
  const now = performance.now()
  input[0] = previous ? (now - previous) / 1000 : 0
  previous = now
  const pad = pollPad()
  input[1] = Number(keys.has('ArrowUp') || keys.has('KeyW')) - Number(keys.has('ArrowDown') || keys.has('KeyS')) || pad
  busy = true
  pending = pool.length
  for (const lane of pool) {
    const pixels = lane.pixels
    lane.worker.postMessage({ input, pixels }, pixels ? [pixels.buffer] : [])
  }
  input.fill(0,2,10)
  input[12] = 0
}
const pool = []
let pending, frame, screen
function onOutput(lane, data) {
  if (data.error) return report(data.error)
  if (data.pcm) { samples[data.id] = data; return }
  if (data.pixels) {
    lane.pixels = data.pixels
    const chunk = frame.width * 24 * 4
    const dest = frame.data
    for (let start = lane.id * chunk, k = 0; start < dest.length; start += pool.length * chunk, k += chunk) {
      dest.set(data.pixels.subarray(k, k + chunk), start)
    }
  }
  if (--pending) return
  busy = false
  if (data.ready) return sendInput()
  screen.putImageData(frame, 0, 0)
  const {scene,score,lives,flags,sounds} = data
  paused = !!(flags & 1)
  state.scene = String(scene)
  state.age = String(data.age)
  state.paused = String(paused)
  state.muted = String(!!(flags & 2))
  state.pearls = String(score)
  state.hearts = String(lives)
  if (flags & 16) fullscreen()
  play(flags, sounds)
  cover.hidden = statusText.hidden = true
  if (document.hidden && !input[12]) return
  if (paused && !input[12]) { timer = setTimeout(checkPad, 80); return }
  const interval = scene === 0 || scene === 5 ? 1000/24 : 1000/60
  const wait = interval - (performance.now() - previous)
  if (wait > 1 && !input[12]) timer = setTimeout(sendInput, wait)
  else sendInput()
}
function report(error) {
  fail = true
  console.error(error)
  statusText.hidden = false
  statusText.textContent = 'Could not load the reef. Reload this page in Chrome.'
}
async function start() {
  const pack = document.getElementById('packed').textContent
  const file = pack && JSON.parse(pack)
  const paths = ['./public/finding-dax.wasm', ...['portrait.png','InterTight.font','dax.pcm','blood.pcm','friends.pcm'].map(x => './game/assets/'+x)]
  const assets = file ? file.assets.map(s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0))) :
    await Promise.all(paths.map(async url => {
      const res = await fetch(url)
      if (!res.ok) throw Error(url)
      return new Uint8Array(await res.arrayBuffer())
    }))
  const url = file ? URL.createObjectURL(new Blob([file.worker], { type:'text/javascript' })) : './browser/player.js'
  const module = await WebAssembly.compile(assets.shift())
  const cores = navigator.hardwareConcurrency || 4
  const small = matchMedia('(pointer:coarse)').matches
  const count = small ? 2 : cores >= 12 ? 7 : cores >= 10 ? 6 : cores >= 6 ? 4 : 2
  canvas.width = count >= 7 ? 2112 : count >= 6 ? 1920 : count >= 4 ? 1280 : 960
  canvas.height = canvas.width * 9 / 16
  screen = canvas.getContext('2d', {alpha: false, desynchronized: true})
  frame = screen.createImageData(canvas.width, canvas.height)
  pending = count
  for (let id = 0; id < count; id++) {
    const worker = new Worker(url)
    const lane = { id, worker }
    pool.push(lane)
    worker.onmessage = ({ data }) => onOutput(lane, data)
    worker.onerror = e => report(e.message)
    worker.postMessage({ width:canvas.width, height:canvas.height, lane:id, count, module, assets })
  }
  if (file) URL.revokeObjectURL(url)
}
start().catch(report)
