# Attic Showdown

**Man vs. squirrel. No mercy in the rafters.**

A fighting game for one or two players that runs in the browser, on a computer or a phone. Best of three.

![The homeowner hits the giant squirrel](site/art/card.png)

## Fighters

- **The Homeowner** (balanced): trench-coat brawler with a heavy punch. Special: Attic Eviction.
- **Giant Squirrel** (rushdown): fast and furious, with a tail whip. Special: Acorn Barrage.

## Controls

|         | Player 1 | Player 2 | Touch   |
| ------- | -------- | -------- | ------- |
| Move    | A / D    | ← / →    | L / R   |
| Jump    | W        | ↑        | UP      |
| Block   | S        | ↓        | BLK     |
| Light   | J        | 1        | LIGHT   |
| Heavy   | K        | 2        | HEAVY   |
| Special | L        | 3        | SPECIAL |
| Menu    | Esc or P | Esc or P | MENU    |

The special needs a full bar. It fills with time, with hits you land and with hits you take. Blocking wears your guard down: when it breaks, you are dizzy.

## Run it

You need [Node](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

Then open the address it prints. The game itself is everything in `site/`: plain HTML, CSS and JavaScript, with no build step and no libraries.

## How it is put together

| Where              | What                                                                                                                                                        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site/js/rules.js` | Every number: speed, reach, damage, time.                                                                                                                   |
| `site/js/sim.js`   | The fight. `step(match, inputs)` gives the next match. No clock, no dice, nothing changed in place.                                                         |
| `site/js/ai.js`    | The computer player. It gets a match and gives back buttons, like a person.                                                                                 |
| `site/js/main.js`  | The thin shell: keys, touches, time, sound, saving.                                                                                                         |
| `art/`             | Draws the pictures. The homeowner's poses all come from one drawing, cut into parts and bent at the joints. The squirrel and the attic are painted by code. |

After a change in `art/`, run `npm run art`.

## Checks

| Command                 | What it proves                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `npm test`              | The rules hold, the computer is fair, the pictures on disk are what the code draws.              |
| `npm run check:screens` | Every screen fits 15 window sizes: nothing scrolls, nothing is cut, covered or too small to hit. |
| `npm run check:play`    | Real keys and touches play the game from start to rematch.                                       |
| `npm run check:guards`  | The tests notice when the game is broken on purpose, in 19 places.                               |

GitHub runs all of them on each push. If they pass, `main` goes online.

## Credits

Game idea, words and the drawing of the homeowner: Ryan.
Lettering: [Jersey 10 and 15](https://github.com/scfried/soft-type-jersey) by The Soft Type Project Authors, [SIL Open Font License](site/fonts/LICENSE.txt).
