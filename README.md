# lantern-labyrinth-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/rixie712/lantern-labyrinth-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/rixie712/lantern-labyrinth-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

🏮 **Lantern Labyrinth** — a torchlit maze game for the desktop browser.
Your lantern only lights what is near: explore to fill the map, find every
golden key, unlock the doors, dodge the patrollers that hunt your light,
and reach the glowing exit portal. Every run is timed and counted, and
each level is a bigger, deeper maze with its own theme.

- 🗺 A map that fills in as you explore, with the exit always starred
- 🗝 Locked doors, golden keys, gems and lantern oil that widens your light
- 👁 Patrollers that wander, spot you and chase — a wrong turn costs a heart
- 🔔 Echo ping (Space/E): a bell ring that briefly reveals keys, gems and
  patrollers within 7 cells through the fog, on a 6-second cooldown
- ⏱ Timed, move-counted runs with par times, stars and score bonuses
- 🤖 A demo bot that plays the maze itself, and click-to-move mouse control
- 🔊 All sound synthesized with WebAudio — no audio files, no network

## Play it

```sh
node serve.ts
# then open http://localhost:8080
```

Move with WASD / arrow keys or click a corridor. Shift dashes, Space/E
fires the echo ping, P pauses, M mutes. The game is plain static files under `game/` — any static server
works, and it plays fully offline.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
