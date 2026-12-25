# Belltown

Page: `belltown.html` (`src/belltown/`), built on the 3D engine of [Furrow in 3D](./furrow-3d.md). One golf table runs a whole town, and the parties it sends out.

## The loop

1. **A shift lines up.** Half the town stands in line, and every card in the deal is loaded with their work: food, wood, stone or building, as strong as the people doing it. A shift has a set number of stock cards.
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

Camp, Hamlet, Village, Town. Each opens institutions, each with one keeper who suits it:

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
| Plays any legal card | 50% | day 17 |
| Looks a few cards ahead | 92% | day 14 |

Nobody has played it by hand for hours yet, so these numbers say it is winnable and rewards care, not that it feels right.

## Where things are

- Rules, no drawing: `rules/`. Town numbers in `data.ts`, everything beyond the gate in `wilds.ts`, a trip beat by beat in `trip.ts`, the shift in `game.ts`.
- The town in 3D: `world/stage.ts`. The road: `world/trail.ts`, with its places in `wildland.ts` and foes in `foes.ts`, all shaped in code.
- Checks: `node tools/belltown-layout-playwright.cjs` (six screen sizes, mouse, touch and keys), `npx vitest run src/belltown`.
- Pictures on the cards and plans are taken from the 3D shapes: `tools/belltown-art-playwright.cjs`, `tools/belltown-places-playwright.cjs`.
- Start partway for a playtest, without touching the save: `?state=hamlet|night|town|tower|late|great`.

## Controls

Drag or tap cards. Keys: 1 to 7 play a column, Space turns the stock, R lays a wild card, Q W E place a plan, D sets out, Escape closes. Hold Ctrl, or press Auto, to play on by itself. Drag the scene to look around, wheel or pinch to move closer.

## Placeholders

Names, foes and kin are placeholders, not story. All villagers are the two painted kin sheets in dyed coats. The sounds are synthesized.

## Not done

- Not tried on a real Galaxy Z Fold 7. Phones get the light build made for Furrow.
- Everyone fights with the same walking pictures. Painted attack frames for the four callings would help the fights most.
- Parties cannot meet each other, and only one is out at a time.
