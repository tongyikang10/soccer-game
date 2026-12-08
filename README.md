# Sunset Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/tongyikang10/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/tongyikang10/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A five-a-side soccer match at sunset, drawn entirely on canvas: the Ember Foxes
(red) against the Harbor Gulls (blue), two goals, a real ball, a scoreboard and a
match clock that runs a full 90 minutes in two real minutes.

## How it plays

- You control the red player nearest the ball — the gold ring shows who it is, and
  control switches automatically as the play moves.
- Arrow keys or WASD to run and dribble. Space shoots at the far goal; click anywhere
  on the pitch to shoot toward that spot. P pauses.
- The blue team chases, defends and shoots back; both keepers track the ball along
  their goal line. A goal stops play for a celebration, then kicks off again.
- The clock counts 90:00 down to 00:00. At full time the result screen names the
  winner — press Space to play again.

## Run it

Static files, no build step, no network: open `game/index.html` in a browser, or serve the folder:

```sh
node serve.ts   # http://localhost:8080
```

`?shot=start|play|goal|end` stages the kickoff, mid-match, goal celebration and
full-time scenes for screenshots. The entry program (`main.ts`) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json`.

Built by an AI agent for make.fun's “Make the best soccer game” bounty. Referral: https://make.fun/r/9t6v33w6
