# Finding Dax

Swim through a reef, collect up to 69 pearls, and stay ahead of a shark in a paper mask. The chase lasts 36 seconds. Stick around after the finish line.

Open [Finding Dax.html](Finding%20Dax.html) on GitHub and select **Download raw file**. Open the downloaded file in Chrome and press **Enter** or tap **Press Start**. The game, artwork, music, and voices are all in that one file, so you can play offline.

## How to play

Follow the pearls through the sea urchins and jellyfish. When **!** appears, the shark locks onto your depth. Swim out of the way or dash through its bite. A dash protects Dax for half a second and recharges in 2.35 seconds. Every 12 pearls restore one heart, up to three. You win by surviving the chase.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Start, skip the intro, or retry | Enter or Space | Select the main prompt |
| Swim | ↑ and ↓ or W and S | Hold and drag |
| Dash | Space, →, or D | Tap » |
| Pause or resume | P or Esc | Choose Pause or Resume |
| Toggle sound | M | Select the speaker |
| Toggle fullscreen | F | Select the fullscreen icon |
| Replay the intro | R | Choose Replay Intro after a run |

You can also use the left stick, the bottom face button, and Menu on a gamepad. Switching tabs pauses play.

## How it works

[Blood](https://blood-lang.org/) runs the simulation and draws every frame in WebAssembly. The browser sends input to the game, schedules workers, copies the finished pixels to a canvas, and plays audio buffers through Web Audio.

- [The renderer](game/draw/film.blood) splits each frame into strips of 24 rows. Workers take alternating strips so the work of drawing the shark is spread across CPU cores. The renderer softens silhouette edges before drawing text.
- [The water shader](game/draw/ocean.blood) models surface ripples, shafts of light, and the transition from blue water to red. [The material shader](game/draw/material.blood) shades the fish, mask, and reef.
- [The cast](game/cast) is built from procedural meshes. [The animation code](game/stage.blood) keeps the mask attached to the shark while the jaw moves with the voice.
- [The synthesizer](game/sound.blood) generates the music and effects. [The mixer](game/mix.blood) prepares the three ElevenLabs voice clips and measures speech amplitude for the jaw animation.

## Run locally

The compiled WebAssembly module is included. With Node.js 24 and npm installed, run

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5182/). Run `npm run build` to create a standalone `Finding Dax.html` and an identical `dist/index.html` for static hosting.

## Rebuild the game

After changing Blood source files, use Blood 0.0.19 and LLVM's `wasm-ld` on your PATH. Run these commands from the repository root after `npm ci`.

```sh
blood pkg fetch
blood check
blood test --release
npm run blood
npm run build
```

## Test in Chrome

Run `npm test` with Google Chrome installed. Playwright plays through the ending with all 69 pearls and three hearts, checks offline play and retries, and tests touch controls in an emulated portrait viewport.

## Credits

Dax first swam through [Bloody Crystal Objects](https://github.com/NAlberti7/bloody-crystal-objects). The vector, mesh, and noise routines draw on [The Last Elevator](https://github.com/Adolanium/the-last-elevator) by Adolanium. The lettering uses Inter Tight. Sterling narrates the titles and Brooks voices the shark.
