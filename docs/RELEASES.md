# Versions and the test version

**Version number.** `VERSION` in `src/edition.js`, shown on the title screen. Three numbers: the last one goes up for fixes and small changes, the middle one for new features or levels, the first one becomes 1 when the game is finished. With each new version: change the number, add a paragraph to `CHANGELOG.md`, commit, and set a tag (`v0.1.0`). A cloud session may not be allowed to push tags. Then set the tag from your own computer or on GitHub under Releases.

**Two branches.**

| Branch | What it is | `EDITION` |
|---|---|---|
| `main` | the game we work on | `null` |
| `playtest` | the version for playtesters, stays as it is until we decide to update it | `{ missions: 1, shop: false }` |

`EDITION` says what a test version offers: `missions` is how many calls can be played, `shop` switches upgrades and perks on or off. The title screen shows "Test version" and lists what is in it. A test version saves its progress separately. All code for this is on `main`. The branch `playtest` only differs in `src/edition.js` and in the title and description in `index.html`.

**Give the playtesters a newer version:** merge a tagged version of `main` into `playtest`, keep `EDITION` as it is there, run `node tests/edition.mjs` and `node tests/train.mjs`, tag it (`v0.2.0-test`), then update the playtest page. To fix a bug only for them, fix it on `main` first and cherry-pick the commit.
