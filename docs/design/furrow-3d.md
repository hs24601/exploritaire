# Furrow in 3D

Page: `furrow3d.html` (`src/furrow3d/`). The rules, the cards, the save and the sounds are Furrow's own (`src/furrow/`). Only the view is new: a real-time 3D valley in three.js in place of the painted map. Progress carries over between the two pages.

See [furrow-farm-golf.md](./furrow-farm-golf.md) for how the farm plays.

## The idea

The farm wakes up as you play. The loop's progress is not a number on a bar, it is the season outside.

| You do this | The valley does this |
|---|---|
| Play any card | A spark leaps from the table to whoever acts, and the sun moves on ten minutes |
| Reach silver, gold or prism | A ring of light runs out through the grass, the wind picks up, and the camera leans in |
| Keep a gold or prism streak | Flowers open where Hero walks. At prism, Hero trails a ribbon of light |
| Finish a building | The camera circles it while a wave of spring rolls out: snow melts, grass greens, trees blossom |
| Sleep on a prism streak | Northern lights over the den, and the crops spark as they grow |
| Win the fair's ribbon | Fireworks over the old tree, before the ribbon card comes up |

The first morning is late winter: snow, bare trees and pale grass. By the fair the whole valley is in blossom. The old tree on top of the den is the one to watch, because it shows how far along you are from almost anywhere.

## What stayed painted

Hero, Banks, Mochi, Dem and Riv are the existing painted sprites. They stand in the valley as cut-outs that turn to face you, take the light, and throw real shadows. A 3D Hero was tried in October and turned down, so this does not bring one back. Ground textures come from the approved watercolour tiles. Everything else (rocks, trees, buildings, crops, hens, fish, tools) is shaped in code, with no downloaded models.

## Camera

It follows Hero, frames each job differently, and always drifts a little.

- Drag the valley to look around, roll the wheel to move closer, double-click to come back. It also drifts back on its own once Hero is walking.
- Trees between the camera and Hero draw down out of the way.
- With reduced motion set on the computer, the drift, the building shots and the opening move are off.

## Speed

The menu has a Graphics setting: Auto, High or Low (`?fx=high`, `?fx=low`).

- **Auto** starts high and gives ground only when frames run late: sharpness first, then grass, soft corner shade, and the pond's reflection.
- **Low** starts with less grass, smaller shadows, no reflection and two lamps instead of four.
- Frames are held near 60 a second on faster screens.
- A frame is roughly 150 to 430 draw calls and 1.3 to 2.2 million triangles at High, about 0.9 million at Low.

Gameplay never waits on the view or depends on an effect.

## Where things are

| File in `src/furrow3d/engine/` | What it does |
|---|---|
| `valley.ts` | Builds the valley, turns each card's result into movement and effects, runs the frame |
| `land.ts`, `grass.ts`, `trees.ts`, `water.ts`, `sky.ts` | The place itself |
| `buildings.ts`, `crops.ts`, `creatures.ts`, `craft.ts` | What the farm adds to it |
| `kin.ts` | The painted kin, their tools and their walking |
| `sparks.ts` | Everything small that flies |
| `camera.ts` | The shots. Every job's framing is one line in `frame()` |
| `shared.ts` | Season, streak light, haze and snow, shared by every surface |
| `finish.ts` | Glow, corner shade, sun shafts, shallow focus and colour |
| `quality.ts` | The graphics levels and the steps Auto takes |

Tuning most likely to be wanted: how fast spring arrives (`springOf` in `valley.ts`), the colours of each hour (`HOURS` in `sky.ts`), and the shots (`frame` in `camera.ts`).

## Checks

- `npx vitest run src/furrow3d src/furrow`
- `node tools/furrow-layout-playwright.cjs furrow3d` checks every screen at 1280x720 and 1912x914, then mouse, touch, keys, looking around and zoom.
- `?hold` (dev only) stops the loop so `window.__valley.step(seconds)` can draw exact frames.

## Not settled yet

- The true frame rate on a real graphics card has not been measured. The checks above ran without one.
- Only desktop layouts were looked at.
- There is no new sound. A soundscape that follows the season and the streak would be the natural next step.
