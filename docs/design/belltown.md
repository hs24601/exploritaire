# Belltown

Page: `belltown.html` (`src/belltown/`), built on the 3D engine of [Furrow in 3D](./furrow-3d.md). One golf table runs a whole town, and the parties it sends out.

## The opening: Hero alone

Asked for on 2026-12-25: "start the game with only Hero, add an intro slice where we add more villagers to increase throughput".

The game starts in the snow with one tent, one fire, one bell and one villager. Hero can do one thing per card, so every card says 1.

1. **One plan on the table:** a cottage. Hero gathers its wood by hand at a fallen tree, because there is no woodlot yet.
2. **The bell calls people in.** Whoever is on the road waits in the shade of the corner. When the shift ends one of them may join, or two if the shift had a streak of nine.
3. **You choose who.** Tam brings wood, Fern food, Banks stone, Juniper builds. Drag them onto the town, tap them, or press Q, W or E. Until Banks joins, the second foundation has no face on it.
4. **Everyone adds one to every card**, there and then: the numbers in the deal turn from 1 to 2 to 3 while you look at them, and what you had already collected stays.
5. **It ends** when all five are there and the cottage stands. A slate shows every shift so far as a bar with the faces of who worked it. From there on it is the town below, with three plans to pick from, wild cards and discoveries.

Whoever is not called in joins by themselves at the next bell, so the opening always ends. The camp thaws a little with each arrival, and is green when the opening is over.

| Hands in line | Work per shift, looks a few cards ahead | Work per shift, plays any legal card |
|---|---|---|
| 1 | 36 | 20 |
| 3 | 141 | 154 |
| 5 | 397 | 236 |

It takes three shifts, about 90 cards (bots, 12 games and 8 games). These are middle values, and a single shift swings a lot with the deal.

**What it changed underneath.** One villager is now worth exactly one on a card, all through the game, so the store, the prices and the building work are counted in a new measure (food ×20/3, wood and stone ×6, work ×4). Later houses cost more than before, since a town of five starts faster than it used to. Saves from before are counted over, and their player is asked once whether to keep the town or start with only Hero.

## The loop

1. **A shift lines up.** Up to five people all stand in line. In a bigger town it is half of them at a time, and the other half next. Every card in the deal is loaded with their work: food, wood, stone or building, one for each person and more for the good ones. A shift has a set number of stock cards.
2. **You play golf.** Each card you play collects its tokens. A streak multiplies them.
3. **The bell rings** when the stock runs out. The line goes to work and walks off the tokens you collected, while you already play the next shift.
4. **The store pays for plans.** You drop a plan on any free lot and the builders do the rest.

No card shakes the screen or rings the bell. The bell belongs to the end of a shift.

| Streak | What it brings in town | What it brings on the road |
|---|---|---|
| 4 cards | Tokens count double | Tokens count double |
| 9 cards | Triple, and a wild card | Triple, and it **breaks a foe's next move** |
| 16 cards | Four times, and a discovery: a blueprint or a better tool | Four times, and a wild card |

## The people

- Everyone finds out what they love by doing it: one of the four trades, looking after others, or the road. The things they love they do much better, and they dress for it.
- Skill has three steps. From the second they are masters, and masters put **master cards** in the deal. These pay for playing well, not just for playing: a prize crop is worth more the later you play it, a great trunk falls on the next column and doubles the card there, a keystone grows with your streak, a fine joint doubles after another building card.
- People who work together become friends and help each other.
- The town book (tap the head count) shows all of them.

## The town growing up

Camp, Hamlet, Village, Town. Each opens institutions, each with one keeper who suits it. Cottages always leave a lot free for every house there can be only one of.

| House | What it changes |
|---|---|
| Tavern | Morale: every new streak has a head start |
| Tailor | Better clothes each dawn, for the work each person loves |
| Workshop | Streak rewards come sooner |
| School | People learn faster |
| Clinic | One more stock card, and parties mend more between rooms |
| Guild hall | A wild card at every dawn, a fourth party member, and the way to the far places |
| Drill yard | Everyone hits harder on the road |

## Parties, trails and delves

**Setting out.** Pick a place and two or three people (four with a guild hall). Four have to stay and mind the town. The town plays on while they are away.

**The same cards.** After each town shift the party gets a shift of its own, if it has something in front of it. The cards are now loaded with swords, shields, hearts and flames, in the mix that this party brings. When the horn sounds, everything you collected becomes one round of sixteen beats that plays out while you deal with the next town shift.

| Token | In the round |
|---|---|
| Swords | Damage, spread over the round. What fells one foe carries on into the next |
| Shields | Soak blows before anyone is hurt |
| Hearts | Go to whoever is worst off |
| Flames | Pay for abilities. What is left over keeps for the next round |

The bar under the swords fills toward felling everything in the room, and the one under the shields toward soaking every blow of the round. So you can see during your golf what is still missing.

**Foes show their next move**, and act on their own countdown. A break takes that move away and puts them off their feet for four beats, in which they take half as much damage again. After that a foe has to land a move before it can be broken again, so shields never stop mattering. Four verbs cover every foe: strike one, slam all, put out flames, and bind. Bound columns are held shut by roots on the party's next deal.

**Four callings, three abilities each**, learned at levels 1, 3 and 6:

| Calling | Abilities |
|---|---|
| Blade | Bite, Takedown, Vice Grip |
| Shield | Brace, Shoulder, Stand Fast |
| Herbalist | Mend, Balm, Wake |
| Lamplighter | Fire, Fira, Firaga |

**Five places**, each showing the way to the next:

| Place | Level | Boss | Relic for the town |
|---|---|---|---|
| Whisperwood | 1 | King Slime | Wood cards hold more |
| Hollow Hill | 4 | Old Cap | One more stock card every shift |
| Moonwater | 9 | The Moon Wisp | Food cards hold more |
| The Stoneworks | 14 | Stone Warden | Stone cards hold more |
| The Underroot | 20 | The Old Root | The bell carries further |

Between fights there are chests, springs, and people who are lost and come home to live in the town. A cleared place comes back six levels harder with better gear. You can turn back between fights and keep everything. If everyone falls, half of what they carried is lost and they rest until morning.

**What ties the two loops together:** the road brings relics that load the town's cards, people, and more goods than the store can hold. The town gives the road its drill yard, guild hall, clinic, smithy and clothes. Whoever loves the road is best at it, and is missed at work while away.

## How hard it is

Measured with bots, 12 games each, setting out every third shift or so (`npx vite-node tools/belltown-trips-sim.ts 12 casual gap=3`):

| | Whisperwood, first try | All five cleared by |
|---|---|---|
| Plays any legal card | 83% | day 20 |
| Looks a few cards ahead | 100% | day 15 |

The town alone, without parties: timber tower on day 4 or 5, great bell on day 7 (looks ahead) or day 10 (any legal card).

Nobody has played it by hand for hours yet, so these numbers say it is winnable and rewards care, not that it feels right.

## Where things are

- Rules, no drawing: `rules/`. Town numbers in `data.ts`, everything beyond the gate in `wilds.ts`, a trip beat by beat in `trip.ts`, the shift in `game.ts`.
- The town in 3D: `world/stage.ts`. The road: `world/trail.ts`, with its places in `wildland.ts` and foes in `foes.ts`, all shaped in code.
- Checks: `node tools/belltown-layout-playwright.cjs` (six screen sizes, mouse, touch and keys), `npx vitest run src/belltown`.
- Pictures on the cards and plans are taken from the 3D shapes: `tools/belltown-art-playwright.cjs`, `tools/belltown-places-playwright.cjs`.
- Start partway for a playtest, without touching the save: `?state=pair|crew|hamlet|night|town|tower|late|great`. `pair` is the opening with two people, `crew` the town right after it.

## Controls

Drag or tap cards. Keys: 1 to 7 play a column, Space turns the stock, R lays a wild card, Q W E place a plan or call someone in, D sets out, Escape closes. Hold Ctrl, or press Auto, to play on by itself. Drag the scene to look around, wheel or pinch to move closer.

## Placeholders

Names, foes and kin are placeholders, not story. All villagers are the two painted kin sheets in dyed coats. The sounds are synthesized.

## Not done

- Not tried on a real Galaxy Z Fold 7. Phones get the light build made for Furrow.
- Everyone fights with the same walking pictures. Painted attack frames for the four callings would help the fights most.
- Parties cannot meet each other, and only one is out at a time.
