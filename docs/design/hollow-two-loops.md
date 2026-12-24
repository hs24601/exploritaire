# Hollow: a vertical slice with two loops

Status: proposal with a playable build, 2026-12-24. Page: `hollow.html`. Code: `src/hollow/`.
Asked for by Eric: a consistent flow for tableau management, a Farmville-style loop of city building, crops and
recruitment in the spirit of Dungeon Village 2, and two separate loops, one for the city and one for combat and dungeon diving.

## The idea in one paragraph

Hollow is a clearing held open by one Haven tree. By day your kin farm, fell trees, build and win over the travellers at
the gate. By night a party goes down into the Underroot, where the Khadroots keep the lost, and carries embers home.
Embers make the tree brighter. A brighter tree opens more land, bigger crews and deeper floors. Both halves are played
on the same seven columns with the same hands, so everything you learn about running cards in the turnip field is what
keeps you alive on floor 6.

## One table for everything

| On the table | In town | In the Underroot |
| --- | --- | --- |
| A **column** is a place | a plot, a tree, a seam | the ground a foe stands on, or open ground |
| A **foundation** is a kin | who is working | who is fighting |
| A **card played** is one job there | water, dig, pick, chop, mine | 1 hit, or 1 guard on open ground |
| A **run** is momentum | every 5th card does ×2, then ×3, then ×4 | the same |
| The **stock** is stamina | a draw costs that kin 1 | a draw costs 1 and gives foes 3 beats |
| A **knack** costs AP from cards | the same six abilities | the same six abilities |

Rules that keep it flowing:

- Golf rules (±1, K and A wrap), 7 columns by 4 rows, refilled from the back forever. A table is never cleared; the work is.
- Never fewer than two foundations. In town the land itself holds one, so even a solo shift has two.
- A draw is never wasted. The stock turns up the livelier of two rolls, and always something that can be played.
- Dealt cards have "grain": some follow the card in front by one. Grain is the single dial for how runny a place feels
  (0.30 in the field, 0.24 in the quarry, falling from 0.28 to 0.16 as you go deeper).
- A shift ends by being finished. Seven places hold about 30 jobs, so a good shift sweeps them all.
- Kin keep the rank they ended on. Tomorrow's first card is set up by today's last one.
- Auto (Ctrl or the button) plays cards only. It never draws, casts, collects or ends anything.

The six knacks each bend one word of that grammar: Pounce (a place), Flurry (every place), Shoulder (neighbours),
Ebb (stamina), Stand Fast (the run), Starlight (the cards). Recruiting a kin adds a new verb to both loops at once.

## Loop one: the town

One day: breakfast report, sow and build, send each kin to one shift, then sleep or go below.

- **Field.** Seven plots. Dry ones want water, or they simply don't grow that night. Tending enriches soil for a bigger
  crop. Nothing withers: a missed day costs time, never the harvest. Sow by sweeping a seed across the plots.
- **Crops.** Turnip (1 night), berry (2 nights, big yield), pumpkin (3 nights, triple food, light 2), starbloom (from seeds
  found below). Crops feed kin (3 each per night, or half stamina tomorrow), win guests over, and pack as trail food.
- **Grove and quarry.** Trees and seams pay a bonus for the last cut, so finishing beats spreading out. They rest two nights.
- **Buildings.** Nine, on eleven lots. Each does one thing for one loop, and three pairs of neighbours earn a bonus
  (campfire + bench is a Hearth). Appeal brings travellers' tips and new faces to the gate.
- **Recruitment.** Guests warm to a daily gift, to a building they like, and to watching a good run. Full hearts and a free
  bed, and they move in. More kin means more seats, and more seats means longer runs. That is the town's real reward.

## Loop two: the Underroot

- **Route.** A small branching map, 3 floors at first, then 5, then 7. Fights, brutes, caches to dig, springs, a lost kin.
- **Fights.** Foes stand across columns, so *where* you play is who you hit. Every foe shows what it will do and in how
  many beats: a card is one beat, a draw is three. Empty its poise first and it is **broken**: it loses that move and takes
  double. Open ground gives guard. All foes share four verbs (strike, slam, bind, drain); only the boss has its own rule.
- **After each room.** Pick one of three: something for the town, or a boon for the rest of tonight. Then go on or climb home.
- **Falling** costs half the pack and leaves the party sore tomorrow. Nothing is ever lost for good.
- **The Old Root.** The boss is the tableau. Its roots bind your columns, and tearing one loose by playing beside it is
  what hurts it most. Bring its Heartwood home and the tree flowers, which ends the slice.

## How they feed each other

| Town gives the delve | The delve gives the town |
| --- | --- |
| Kin, and so foundations and knacks | Embers, which raise the light (the quarry only ever hides a few) |
| Stamina: a kin who worked goes down tired | Dem, freed from the roots on the last floor |
| Trail food from the crops | Starbloom seeds, which Cir loves |
| Campfire guard, rack slots, lantern light | Wood and stone, so a night below also builds |

The daily question is who works and who rests for tonight. Two kin make that a real trade-off, and six make it a plan.

## What I took from Dungeon Village 2, and what I changed

Kept: facilities attract adventurers, gifts and tastes win them over, residents make the place work, variety and
neighbours matter, and a town rank gates the bigger dungeons. Changed: there, dispatch is something you watch. Here the
dispatch is the game, and the town's growth shows up on the table as another seat.

## Does it flow? (bots, whole games)

`npx vite-node tools/hollow-sim.ts 150 casual` and `40 planner`. "Casual" mostly takes the useful card in front of it;
"planner" looks a few cards ahead. These are bots, so treat the numbers as a shape, not a promise.

| | Casual | Planner |
| --- | --- | --- |
| Cards per shift (p10 / median / p90) | 14 / 29 / 48 | 21 / 35 / 66 |
| Shifts swept clean | 56% | 72% |
| Draws that led to a run of 5 or more | 49% | 62% |
| Draws that fizzled at 0 or 1 | 21% | 17% |
| Cards per delve at light 1, 2, 3 (median) | 34, 59, 59 | 40, 67, 64 |
| Delves that fell at light 1, 2, 3 | 0%, 2%, 27% | 0%, 0%, 14% |
| Light 2, light 3, Heartwood (median day) | 6, 10, 11 | 6, 9, 10 |

Thinking ahead pays about a fifth more cards per shift and halves the falls late on, without locking a relaxed player out.

Things the simulation changed: foes first acted only on draws, and long runs made fights harmless, so they now count
beats. Kin first ate 2 a night and the field didn't matter, so they now eat 3.

## Try it

- `/hollow.html` keeps a save. New game is in the menu.
- Checkpoints that never touch the save: `?state=field`, `?state=delve`, `?state=village`, `?state=boss`. Add `&seed=7` for another deal.
- Keys: 1 to 7 play a column, A S D F draw for a kin, Space draws for the freshest, Q W E R use a knack, Ctrl is Auto.
- Everything also drags: cards and stamina onto foundations, knacks onto places, kin onto sites, plans onto lots, food onto kin.

## Checks

- `npx vitest run src/hollow` (rules), `node tools/hollow-layout-playwright.cjs` (every screen at 1280x720 and 1912x914, plus real mouse, touch and keys).
- Tuning lives in one file: `src/hollow/rules/data.ts`.
- Art is downsized from the approved set by `tools/hollow-art.cjs`. Khadroots, the Old Root, turnips, pumpkins, soil, pots
  and boulders are **drawn placeholders** waiting for painted versions. Dropping a file with the same name into
  `public/assets/runtime/hollow/v1/` replaces one.
- Kin are the current game actors as placeholders, not story canon.

## Not in the slice, worth trying next

1. **Requests at the gate.** Travellers ask for something specific ("4 pumpkins by day 9"), which gives each day a goal beyond more.
2. **Kin friendships.** Pairs who share a table grow a combo, as in the idle village.
3. **Seasons**, which change the crops and the grain of the field.
4. **Raids.** The dark comes up once in a while and the town's own lots become the seven places.
5. **Bringing it into the painted village map**, if this structure is the one to keep.
