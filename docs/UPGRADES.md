# Upgrades and perks draft

**Status: draft, and already playable.** Numbers live in `src/data.js` (`UPGRADES`, `PERKS`, `RANKS`).

## The idea: two currencies, two feelings

| | Coins | Cookies |
|---|---|---|
| **Comes from** | Doing the job well | Being kind |
| **Buys** | Upgrades for truck, gear and station | Perks for you |
| **Question it asks** | "What does the brigade need?" | "What kind of firefighter am I?" |

Cookies come from people you rescue and from small **chores at home** (turn off the stove, say goodbye properly). A chore costs seconds during the alarm, so you choose between speed and kindness.

## Stars

Each mission has three stars. They unlock perks and raise your rank.

1. **People:** everyone safe and awake
2. **Fast:** home and drive together within the goal time
3. **Special goal:** different on each site, such as "no electric shocks" or "the hut is still standing". Fainting loses this star.

You can finish a mission with no stars. Replays count only if you improve.

## What you earn

- **Coins, first time:** 90 + 45 per star. Minus 10 for each item you radio for, and minus 3 per bump while driving (at most 20).
- **Coins, replay:** 20 + 45 per new star.
- **Cookies:** 3 per person, 2 per animal, 2 for finishing, plus chores. Half on replays.

A perfect story run earns about 2,700 coins. All upgrades together cost 5,040, so **you cannot buy everything in one run**. That is intended.

## Upgrades (coins)

| Group | Upgrade | Levels | Cost |
|---|---|---|---|
| Truck | Bigger lockers | +1 / +2 / +3 equipment slots | 150 / 300 / 500 |
| Truck | Water tank | +40% / +90% water | 120 / 260 |
| Truck | Engine tuning | +10% / +20% speed | 140 / 280 |
| Truck | Louder siren | cars react from further away / and clear faster | 100 / 220 |
| Truck | Navigation | exact target / best route around roadworks | 180 / 320 |
| Gear | Longer hose | +35% / +80% reach | 90 / 200 |
| Gear | Stronger pump | harder / much harder water jet | 160 / 340 |
| Gear | Bigger air bottles | +40% / +90% air | 130 / 260 |
| Gear | Better turnout gear | 25% / 45% less heat damage | 150 / 310 |
| Gear | Tool belt | carry 3 tools instead of 2 | 220 |
| Station | Equipment trolley | bring 3 / 4 slots to the truck at once (instead of 2) | 80 / 180 |
| Station | Spare kit locker | station gear goes on at normal speed | 110 |
| Station | Standard load | hose and axe always on the truck, no slots | 240 |

## Perks (cookies, need stars)

| Perk | Effect | Cookies | Stars |
|---|---|---|---|
| Quick change | Put on gear 35% faster | 8 | 0 |
| Sprinter | Run 12% faster | 10 | 0 |
| Light sleeper | No groggy start | 8 | 2 |
| Hurdler | Climb fences and windows twice as fast | 10 | 3 |
| Old hand's hunch | Marks more useful items in the station | 12 | 5 |
| Animal whisperer | Animals trust you without treats | 12 | 6 |
| Iron lungs | Smoke harms you 35% slower | 16 | 8 |
| Strong arms | Carry people at nearly full speed | 16 | 10 |
| Steady hands | Set up equipment faster | 18 | 12 |
| Second wind | Once per mission, get up instead of fainting | 22 | 16 |

## Ranks

Trainee (0 stars), Firefighter (4), Senior Firefighter (9), Crew Leader (15), Fire Officer (22), Deputy Chief (30), Legend of Lindenbrook (36). Ranks are only a title for now.

## Ideas not built yet

- **A second volunteer** you can give one order to on site ("hold the hose here").
- **Door breaker:** force locked doors by hand in less than the usual minute, e.g. 40 and then 25 seconds.
- **Perk slots:** learn all, but take only three along. More choice, but more menus.
- **Choices per upgrade:** a big slow tank or a small fast one.
- **Station decoration** bought with cookies.
