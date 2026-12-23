// One long-running Blood call owns the meshes, font, audio and game state.
// Asyncify lets it yield at next_frame on browsers without wasm JSPI.
async function boot({ width, height, lane, count, module, assets }) {
  let wasm, stack, input, pixels, step
  function next_frame(ptr, count) {
    if (wasm.asyncify_get_state() === 2) {
      wasm.asyncify_stop_rewind()
      new Float32Array(wasm.memory.buffer, ptr, count).set(input)
      return 1
    }
    wasm.asyncify_start_unwind(stack)
    return 0
  }
  function clip(id, ptr, count, rate, repeat) {
    const pcm = new Float32Array(wasm.memory.buffer, ptr, count).slice()
    postMessage({ id, pcm, rate, repeat }, [pcm.buffer])
  }
  function present(ptr, count, scene, age, score, lives, flags, sounds) {
    if (!pixels || pixels.length !== count * 4) pixels = new Uint8ClampedArray(count * 4)
    pixels.set(new Uint8ClampedArray(wasm.memory.buffer, ptr, count * 4))
    postMessage({ scene, age, score, lives, flags, sounds, pixels }, [pixels.buffer])
  }
  const instance = await WebAssembly.instantiate(module, { env: { next_frame, clip, present } })
  wasm = instance.exports
  wasm.__wasm_call_ctors?.()
  const args = assets.flatMap(bytes => {
    const ptr = wasm.blood_alloc(bytes.length, 16)
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes)
    return [ptr, bytes.length]
  })
  stack = wasm.blood_alloc(65536, 16)
  new Uint32Array(wasm.memory.buffer, stack, 2).set([stack + 8, stack + 65536])
  step = () => {
    const result = wasm.dive(width, height, lane, count, ...args)
    if (wasm.asyncify_get_state() !== 1) throw Error('Blood stopped (' + result + ')')
    wasm.asyncify_stop_unwind()
  }
  step()
  onmessage = ({ data }) => {
    input = data.input
    pixels = data.pixels
    wasm.asyncify_start_rewind(stack)
    step()
  }
  postMessage({ ready: true })
}
onmessage = ({ data }) => boot(data).catch(e => postMessage({ error: e.message }))
