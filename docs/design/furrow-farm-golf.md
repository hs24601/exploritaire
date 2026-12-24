# Furrow: a farm that runs on golf

Status: playable prototype, 2026-12-24. Page: `furrow.html`. Code: `src/furrow/`. Branch: `claude/farm-life-golf`.
Asked for by Eric: something close to Stardew Valley's farm work, where every action is a golf receipt, walking included.
The game guides the farmer to farm, build and sleep; the player only plays golf; better streaks give better outcomes.

## The idea in one paragraph

Hero wakes up, looks at the farm, and decides what needs doing. You never choose for them. You play golf, and each card
you play is one thing Hero does: a few steps down the path, a row hoed, a bucket of water, a swing of the axe, an hour of
sleep. The streak decides how well it goes. A long one carries Hero across the farm in two cards and brings home
prism-star pumpkins. A short one gets the same work done, slower and plainer.

## What a card does

| The next card | Plain | Silver (4+) | Gold (9+) | Prism (16+) |
| --- | --- | --- | --- | --- |
| Walk | 3 tiles | 4 | 5, and Hero may spot a flower | 7, the same |
| Hoe, sow, water | 1 plot | 2 | 3 | 5 |
| Harvest, collect eggs, pick flowers | plain | silver, sells for 1.4× | gold, 2× | prism, 3× |
| Chop, mine, hammer | 1 hit | 2 | 3, and rocks may hold a geode | 4, the same |
| Cast | mostly minnows | luck tilts toward perch and moonfish | more | most |
| Reel in | 1 | 2 | 3 | 4 |
| Sell | list price | +10% | +20% | +35% |
| Visit a neighbour | 1 heart | 2 | 3 | 4 |
| Sleep (one hour) | 1 rest | 2 | 3 | 4, and more energy tomorrow |

The streak number sits on the rim of the tray, with one star for each step. The plank over Hero's foundation shows what the next
card will do and which star it would earn.

## The table

- Golf rules (±1, K and A wrap), seven columns by four rows, refilled from the back. It is never redealt, so a streak can
  run from the last chore of the evening through the night and into the next morning.
- **Energy is the stock.** A new foundation card ends the streak, costs 1 energy and half an hour. It never turns up dead.
  At 0 energy you can still draw, but each one costs an hour and Hero heads for bed.
- **The clock.** A card is 10 minutes. Hero wants to be in bed by 10 PM. At 2 AM Hero drops where they stand, sleeps badly
  and loses a few coins.
- **One foundation, then two.** Hero starts alone. The first building is a burrow; Banks moves in and brings a second
  foundation, which lifts the average run from about 6 cards to about 10. The first thing the farm gives back is better golf.
- Tap a card, drag it to a foundation, or drop it on the farm. Keys 1 to 7 play a column, Space draws, Ctrl or Auto plays on
  (cards only, never a draw).

## How Hero decides

`src/furrow/rules/brain.ts`. After every card Hero finishes the job in hand; when it is done, every possible job is scored as
what it earns divided by the cards it will take, walking included, and the best one wins. In practice:

- Mornings go to harvesting, sowing and watering, because an unwatered crop loses a night.
- Hero sells when the basket is worth the walk, and buys the seeds with the best profit a night, avoiding a field of one crop.
- Wood and stone matter most while the next building waits on them. The pond is good for four fish a day (six in rain).
- On rainy days nobody waters. Neighbours get a visit when Hero is passing.
- Bedtime is worked out from the walk home.

The tray shows the next two jobs, found by playing the rules forward, so the agenda is a real forecast.

## The arc

| Building | Gives |
| --- | --- |
| Burrow | Banks, and a second foundation |
| Well | eight plots watered each morning |
| Campfire | 2 more energy a day |
| Coop | three hens, eggs each morning |
| Lanterns | every step one tile longer |
| Fair arch | the spring fair that evening |

The fair is five cards. Each shows one of the season's goods and scores the streak plus that good's usual quality. The total
earns a green, silver, gold or prism ribbon, and then the farm carries on.

Night is played too. Each dream card is an hour of sleep, and the crops grow a little with each one while a slate lists the day.

## What the bots say

150 whole games each (`npx vite-node tools/furrow-sim.ts 150 casual`). A novice takes any legal card, a casual player looks
two cards ahead, a planner looks eight ahead.

| | Novice | Casual | Planner |
| --- | --- | --- | --- |
| Average run | 6.9 | 9.8 | 12.9 |
| Cards played at gold or prism | 29% | 44% | 59% |
| Coins a day | 568 | 758 | 1,004 |
| Fair day (middle, range) | 17 (14 to 22) | 14 (13 to 16) | 13 (11 to 15) |
| Green / silver / gold / prism ribbons | 10 / 70 / 51 / 19 | 0 / 38 / 61 / 51 | 0 / 22 / 50 / 78 |

About 73 cards make a day and about 1,100 cards reach the fair. Walking is 27% of all cards. These are bots: they say the
pacing holds together, not that it is fun.

## What is placeholder

- The kin are stand-ins, not canon. Hero, Banks, Mochi, Dem, Riv, the pines, buildings and most crops use existing painted art.
- Tools, hens, fish, eggs, flowers, the coop, reeds and the ribbon are drawn by `tools/furrow-art/props.cjs`. Drop a painted
  file of the same name into `public/assets/runtime/furrow/v1/` to replace one.
- The ground is one image made from the approved watercolour tiles by `tools/furrow-art/ground.py`.

## Try it

`npm run dev`, then `http://localhost:5178/furrow.html`. Checkpoints that never touch the save: `?state=duo`, `?state=night`,
`?state=late`, `?state=fair`. On the PC this file is `C:\dev\Exploritaire\docs\design\furrow-farm-golf.md`.

Checks: `npx vitest run src/furrow`, `node tools/furrow-layout-playwright.cjs`.

## Worth trying next

1. **Seasons.** Let the table change with the year: a summer deal that runs longer, a winter one with fewer columns.
2. **A nudge.** One or two standing wishes the player can set ("more fish"), still without picking jobs.
3. **More hands.** Each kin who moves in brings a foundation and a trade, using what Hollow already has.
